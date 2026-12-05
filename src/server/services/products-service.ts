import { Errors, paginated, rangeOf, type Paginated } from "@/lib/api/response";
import { requireOrg } from "@/lib/api/guard";
import type { DB } from "@/lib/api/guard";
import { applyFilters } from "@/lib/api/query-filter";
import { invalidateStorefrontCache } from "@/lib/cache/public-products-cache";
import type { Database } from "@/types/database";
import type { ListQuery } from "./_crud-factory";

const STORAGE_BUCKET = "product-images";
const STORAGE_PUBLIC_PREFIX = `/storage/v1/object/public/${STORAGE_BUCKET}/`;

function extractStoragePaths(urls: (string | null | undefined)[]): string[] {
  const paths: string[] = [];
  for (const url of urls) {
    if (!url) continue;
    const idx = url.indexOf(STORAGE_PUBLIC_PREFIX);
    if (idx !== -1) {
      paths.push(decodeURIComponent(url.slice(idx + STORAGE_PUBLIC_PREFIX.length)));
    }
  }
  return paths;
}

async function deleteStorageFiles(db: DB, paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  await (db as unknown as { storage: { from: (b: string) => { remove: (p: string[]) => Promise<unknown> } } })
    .storage.from(STORAGE_BUCKET).remove(paths);
}

type ProductRow = Database["public"]["Tables"]["products"]["Row"];
type ProductInsert = Database["public"]["Tables"]["products"]["Insert"];
type ProductUpdate = Database["public"]["Tables"]["products"]["Update"];

type ProductGiftRow = {
  product_id: string;
  gift_product_id: string;
};

type GiftProductLite = Pick<ProductRow, "id" | "name" | "slug" | "thumbnail_url" | "status">;

type ProductWithGifts = ProductRow & {
  gift_product_ids: string[];
  gifts: GiftProductLite[];
  variants_count?: number;
  total_stock?: number;
  primary_sku?: string | null;
  min_price?: number | null;
};

function parseProductInput(input: ProductInsert | ProductUpdate) {
  const payload = { ...(input as Record<string, unknown>) };
  const rawGiftIds = payload.gift_product_ids;
  delete payload.gift_product_ids;
  const giftProductIds = Array.isArray(rawGiftIds)
    ? rawGiftIds.map(String).filter(Boolean)
    : undefined;
  return {
    payload: payload as ProductInsert | ProductUpdate,
    giftProductIds,
  };
}

async function syncProductGifts(db: DB, productId: string, giftProductIds: string[] | undefined) {
  if (!giftProductIds) return;
  const uniq = [...new Set(giftProductIds)].filter((id) => id !== productId);
  const { error: delErr } = await db.from("product_gifts").delete().eq("product_id", productId);
  if (delErr) throw delErr;
  if (uniq.length === 0) return;
  const rows = uniq.map((giftId) => ({ product_id: productId, gift_product_id: giftId }));
  const { error: insErr } = await db.from("product_gifts").insert(rows);
  if (insErr) throw insErr;
}

async function attachGifts(db: DB, products: ProductRow[]): Promise<ProductWithGifts[]> {
  if (products.length === 0) return [];
  const productIds = products.map((p) => p.id);

  const { data: links, error: linksError } = await db
    .from("product_gifts")
    .select("product_id,gift_product_id")
    .in("product_id", productIds);
  if (linksError) throw linksError;

  const normalizedLinks = ((links ?? []) as ProductGiftRow[]).filter((l) => l.product_id && l.gift_product_id);
  const allGiftIds = [...new Set(normalizedLinks.map((l) => l.gift_product_id))];

  let giftMap = new Map<string, GiftProductLite>();
  if (allGiftIds.length > 0) {
    const { data: gifts, error: giftsError } = await db
      .from("products")
      .select("id,name,slug,thumbnail_url,status")
      .in("id", allGiftIds);
    if (giftsError) throw giftsError;
    giftMap = new Map((gifts ?? []).map((g: GiftProductLite) => [g.id, g]));
  }

  const byProduct = new Map<string, string[]>();
  for (const link of normalizedLinks) {
    if (!byProduct.has(link.product_id)) byProduct.set(link.product_id, []);
    byProduct.get(link.product_id)?.push(link.gift_product_id);
  }

  return products.map((p) => {
    const giftIds = byProduct.get(p.id) ?? [];
    const gifts = giftIds.map((id) => giftMap.get(id)).filter((g): g is GiftProductLite => Boolean(g));
    return {
      ...p,
      gift_product_ids: giftIds,
      gifts,
    };
  });
}

export const productsService = {
  table: "products",

  async list(db: DB, query: ListQuery = {}): Promise<Paginated<ProductWithGifts>> {
    const page = Math.max(1, Number(query.page ?? 1));
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize ?? 20)));
    const { from, to } = rangeOf(page, pageSize);

    let sortCol = "created_at";
    let asc = false;
    if (query.sort) {
      const [col, dir] = query.sort.split(":");
      if (["name", "created_at", "updated_at"].includes(col)) {
        sortCol = col;
        asc = dir !== "desc";
      }
    }

    const buildBaseQuery = (cols: string, withCount = false) => {
      let q = withCount
        ? db.from("products").select(cols, { count: "exact" })
        : db.from("products").select(cols);

      if (query.search) {
        // Tách từng từ: mỗi từ phải khớp %từ% ở name/slug/short_description (AND giữa các từ)
        const words = query.search
          .replace(/[%_,()*\\"']/g, " ")
          .trim()
          .split(/\s+/)
          .filter(Boolean);
        for (const w of words) {
          const slugW = w.toLowerCase();
          q = q.or(`name.ilike.%${w}%,slug.ilike.%${slugW}%,short_description.ilike.%${w}%`);
        }
      }

      q = applyFilters(q, query.filters);
      return q;
    };

    // Tối ưu cho các query đếm nhanh (pageSize = 1): bỏ qua toàn bộ bước enrich & stock sort
    if (pageSize === 1) {
      const { data, error, count } = await buildBaseQuery("id", true)
        .order(sortCol, { ascending: asc })
        .range(0, 0);
      if (error) throw error;
      const lite: ProductWithGifts[] = ((data ?? []) as ProductRow[]).map((p) => ({
        ...p,
        gift_product_ids: [],
        gifts: [],
      }));
      return paginated(lite, count ?? 0, page, pageSize);
    }

    // 1. Lấy toàn bộ ID khớp filter (nhẹ, chỉ 1 cột id) + các dòng stock_levels > 0 song song
    //    để đẩy toàn bộ sản phẩm hết hàng xuống các trang cuối, ưu tiên còn hàng + mới nhất lên trang 1, 2, 3...
    const [allMatchedRes, positiveStocksRes] = await Promise.all([
      buildBaseQuery("id", true).order(sortCol, { ascending: asc }).limit(5000),
      db
        .from("stock_levels")
        .select("product_variant_id, available_qty")
        .gt("available_qty", 0),
    ]);
    if (allMatchedRes.error) throw allMatchedRes.error;

    const totalCount = allMatchedRes.count ?? (allMatchedRes.data?.length ?? 0);
    const matchedIds = ((allMatchedRes.data ?? []) as Array<{ id: string }>).map((r) => r.id);
    if (matchedIds.length === 0) {
      return paginated([], totalCount, page, pageSize);
    }

    // Map các product_id có ít nhất 1 biến thể active còn hàng (available_qty > 0)
    const positiveVariantIds = Array.from(
      new Set(
        ((positiveStocksRes.data ?? []) as Array<{ product_variant_id: string | null }>)
          .map((s) => s.product_variant_id)
          .filter((id): id is string => Boolean(id)),
      ),
    );

    const inStockProductIds = new Set<string>();
    if (positiveVariantIds.length > 0) {
      // Chia lô 500 phòng trường hợp có nhiều variant còn hàng
      for (let i = 0; i < positiveVariantIds.length; i += 500) {
        const chunk = positiveVariantIds.slice(i, i + 500);
        const { data: vRows } = await db
          .from("product_variants")
          .select("product_id, is_active")
          .in("id", chunk);
        for (const v of (vRows ?? []) as Array<{ product_id: string | null; is_active: boolean | null }>) {
          if (v.product_id && v.is_active !== false) {
            inStockProductIds.add(v.product_id);
          }
        }
      }
    }

    // Phân 2 nhóm giữ nguyên thứ tự sort (mới nhất lên đầu): còn hàng trước → hết hàng sau
    const inStockIds: string[] = [];
    const outOfStockIds: string[] = [];
    for (const id of matchedIds) {
      if (inStockProductIds.has(id)) {
        inStockIds.push(id);
      } else {
        outOfStockIds.push(id);
      }
    }
    const orderedIds = [...inStockIds, ...outOfStockIds];
    const pageIds = orderedIds.slice(from, to + 1);
    if (pageIds.length === 0) {
      return paginated([], totalCount, page, pageSize);
    }

    // 2. Chỉ tải dữ liệu đầy đủ (products, gifts, variants) cho đúng 20 sản phẩm của trang hiện tại
    const [productsRes, variantsRes] = await Promise.all([
      db.from("products").select("*").in("id", pageIds),
      db
        .from("product_variants")
        .select("id, product_id, sku, selling_price, is_active")
        .in("product_id", pageIds),
    ]);
    if (productsRes.error) throw productsRes.error;

    const rowMap = new Map(((productsRes.data ?? []) as ProductRow[]).map((p) => [p.id, p]));
    const orderedRows = pageIds
      .map((id) => rowMap.get(id))
      .filter((p): p is ProductRow => Boolean(p));

    type VariantLite = {
      id: string;
      product_id: string | null;
      sku: string | null;
      selling_price: number | null;
      is_active: boolean | null;
    };
    const variants = (variantsRes.data ?? []) as VariantLite[];
    const pageVariantIds = variants.map((v) => v.id).filter(Boolean);

    const [withGifts, pageStocksRes] = await Promise.all([
      attachGifts(db, orderedRows),
      pageVariantIds.length > 0
        ? db
            .from("stock_levels")
            .select("product_variant_id, available_qty")
            .in("product_variant_id", pageVariantIds)
        : Promise.resolve({ data: [] as Array<{ product_variant_id: string | null; available_qty: number | null }> }),
    ]);

    const stockByVariant = new Map<string, number>();
    for (const s of (pageStocksRes.data ?? []) as Array<{ product_variant_id: string | null; available_qty: number | null }>) {
      if (!s.product_variant_id) continue;
      stockByVariant.set(
        s.product_variant_id,
        (stockByVariant.get(s.product_variant_id) ?? 0) + Number(s.available_qty ?? 0),
      );
    }

    const countMap = new Map<string, number>();
    const stockMap = new Map<string, number>();
    const skuMap = new Map<string, string>();
    const priceMap = new Map<string, number>();

    for (const v of variants) {
      const pid = v.product_id;
      if (!pid) continue;
      countMap.set(pid, (countMap.get(pid) ?? 0) + 1);

      if (v.is_active !== false) {
        stockMap.set(pid, (stockMap.get(pid) ?? 0) + (stockByVariant.get(v.id) ?? 0));
      }
      if (v.sku && !skuMap.has(pid)) {
        skuMap.set(pid, v.sku);
      }
      if (typeof v.selling_price === "number" && v.selling_price > 0) {
        const cur = priceMap.get(pid);
        if (cur == null || v.selling_price < cur) {
          priceMap.set(pid, v.selling_price);
        }
      }
    }

    for (const p of withGifts) {
      p.variants_count = countMap.get(p.id) ?? 0;
      p.total_stock = stockMap.get(p.id) ?? 0;
      p.primary_sku = skuMap.get(p.id) ?? null;
      p.min_price = priceMap.get(p.id) ?? null;
    }

    return paginated(withGifts, totalCount, page, pageSize);
  },

  async getById(db: DB, id: string): Promise<ProductWithGifts> {
    const { data, error } = await db.from("products").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!data) throw Errors.notFound("products");
    const withGifts = await attachGifts(db, [data as ProductRow]);
    return withGifts[0];
  },

  async create(db: DB, input: ProductInsert): Promise<ProductWithGifts> {
    const { payload, giftProductIds } = parseProductInput(input);
    const { orgId } = await requireOrg();
    const draft = { ...(payload as Record<string, unknown>) };
    if (draft.organization_id == null) draft.organization_id = orgId;

    const { data, error } = await db.from("products").insert(draft).select().single();
    if (error) throw error;

    await syncProductGifts(db, data.id, giftProductIds);
    const withGifts = await attachGifts(db, [data as ProductRow]);
    invalidateStorefrontCache();
    return withGifts[0];
  },

  async update(db: DB, id: string, input: ProductUpdate): Promise<ProductWithGifts> {
    // 1. Lấy thông tin sản phẩm cũ để biết các file ảnh cũ
    const { data: oldData } = await db.from("products").select("thumbnail_url, images").eq("id", id).maybeSingle();
    const oldImages = Array.isArray(oldData?.images) ? (oldData.images as string[]) : [];
    const oldUrls = [oldData?.thumbnail_url, ...oldImages].filter((u): u is string => !!u);

    const { payload, giftProductIds } = parseProductInput(input);
    const { data, error } = await db.from("products").update(payload).eq("id", id).select().single();
    if (error) throw error;

    await syncProductGifts(db, id, giftProductIds);

    // 2. So sánh ảnh mới và cũ để xóa những ảnh cũ không còn được sử dụng
    const newImages = Array.isArray(data.images) ? (data.images as string[]) : [];
    const newUrls = new Set([data.thumbnail_url, ...newImages].filter((u): u is string => !!u));

    const unusedUrls = oldUrls.filter((url) => !newUrls.has(url));
    const unusedPaths = extractStoragePaths(unusedUrls);
    if (unusedPaths.length > 0) {
      await deleteStorageFiles(db, unusedPaths);
    }

    const withGifts = await attachGifts(db, [data as ProductRow]);
    invalidateStorefrontCache();
    return withGifts[0];
  },

  async remove(db: DB, id: string): Promise<{ id: string }> {
    // 1. Lấy thông tin sản phẩm để biết các file ảnh cần xóa
    const { data } = await db.from("products").select("thumbnail_url, images").eq("id", id).maybeSingle();
    const images = Array.isArray(data?.images) ? (data.images as string[]) : [];
    const urlsToDelete = [data?.thumbnail_url, ...images].filter((u): u is string => !!u);

    // 2. Xóa sản phẩm khỏi DB (các product_gifts sẽ tự cascade hoặc có thể tự xử lý)
    const { error } = await db.from("products").delete().eq("id", id);
    if (error) throw error;

    // 3. Xóa các file ảnh khỏi Supabase Storage
    const pathsToDelete = extractStoragePaths(urlsToDelete);
    if (pathsToDelete.length > 0) {
      await deleteStorageFiles(db, pathsToDelete);
    }

    invalidateStorefrontCache();
    return { id };
  },
};
