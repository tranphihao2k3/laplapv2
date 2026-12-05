import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/api/guard";
import { ok, handleError } from "@/lib/api/response";
import { extractQuickSpecs, mergeSpecSources, type QuickSpec } from "@/lib/products/quick-specs";

type VariantRow = {
  id: string;
  product_id: string | null;
  sku: string | null;
  barcode: string | null;
  name: string | null;
  selling_price: number | null;
  is_active: boolean | null;
  specs: Record<string, unknown> | null;
  attributes: Record<string, unknown> | null;
};

type ProductRow = {
  id: string;
  name: string;
  thumbnail_url: string | null;
  status: string | null;
  created_at?: string | null;
};

type StockRow = {
  product_variant_id: string | null;
  available_qty: number | null;
};

/** Một biến thể (variant) trong kết quả tìm kiếm POS. */
export type PosHit = {
  variant_id: string;
  product_id: string | null;
  display_name: string;
  product_name: string | null;
  variant_name: string | null;
  sku: string | null;
  barcode: string | null;
  thumbnail_url: string | null;
  selling_price: number;
  stock: number;
  /** Cấu hình nhanh (CPU / RAM / SSD / VGA / Màn hình) của riêng variant này. */
  specs: QuickSpec[];
  /** Số biến thể active của product chứa variant này (>= 2 → thu ngân cần chọn). */
  variant_count: number;
  /** true nếu variant này khớp từ khoá tìm kiếm (dùng để sắp xếp ưu tiên). */
  matched: boolean;
};

/** Gom các variant của cùng 1 product thành 1 nhóm để hiển thị trên POS. */
export type PosGroup = {
  product_id: string | null;
  product_name: string | null;
  thumbnail_url: string | null;
  /** Thời điểm tạo SP — dùng để xếp máy mới nhất lên đầu. */
  created_at: string | null;
  /** Tổng số biến thể active của product. */
  variant_count: number;
  /** Giá thấp nhất trong các variant (0 = chưa có giá). */
  min_price: number;
  /** Giá cao nhất trong các variant (0 = chưa có giá). */
  max_price: number;
  /** Tồn kho cộng dồn của product tại cửa hàng đang chọn. */
  total_stock: number;
  /** Các biến thể của product (đã sắp xếp: khớp từ khoá → còn hàng → giá). */
  variants: PosHit[];
};

export async function GET(req: NextRequest) {
  try {
    await requireUser();
    const supabase = await createClient();
    const sp = req.nextUrl.searchParams;
    const rawSearch = (sp.get("search") ?? "").trim();
    const term = rawSearch.replace(/[%_,()*\\"']/g, " ").trim();
    const words = term ? term.split(/\s+/).filter(Boolean) : [];
    const shopId = (sp.get("shop_id") ?? "").trim();
    const limit = Math.min(100, Math.max(1, Number(sp.get("limit") ?? 24)));

    // Kho thuộc cửa hàng đang chọn → tồn POS chỉ tính trong các kho này
    let shopWarehouseIds: string[] | null = null;
    if (shopId) {
      const { data: warehouses, error: wErr } = await supabase
        .from("warehouses")
        .select("id")
        .eq("shop_id", shopId)
        .eq("is_active", true);
      if (wErr) throw wErr;
      const warehouseRows = (warehouses ?? []) as Array<{ id: string }>;
      shopWarehouseIds = warehouseRows.map((w) => w.id);
    }

    // 1) Tìm products khớp search → lấy product_ids
    //    Không có từ khoá → lấy pool rộng SP active mới nhất (để sau khi đẩy hết hàng
    //    xuống cuối vẫn còn đủ SP còn hàng mới nhất lấp đầy lưới POS).
    let productIds: string[] = [];
    let productMap = new Map<string, ProductRow>();

    if (words.length > 0) {
      let pq = supabase
        .from("products")
        .select("id,name,thumbnail_url,status,created_at")
        .order("created_at", { ascending: false })
        .limit(Math.min(120, Math.max(limit * 2, 40)));
      for (const w of words) {
        const slugW = w.toLowerCase();
        pq = pq.or(`name.ilike.%${w}%,slug.ilike.%${slugW}%`);
      }
      const { data: products, error } = await pq;
      if (error) throw error;
      const rows = (products ?? []) as ProductRow[];
      productIds = rows.map((p) => p.id);
      productMap = new Map(rows.map((p) => [p.id, p]));
    } else {
      const candidateLimit = Math.min(200, Math.max(limit * 4, 100));
      const { data: products, error } = await supabase
        .from("products")
        .select("id,name,thumbnail_url,status,created_at")
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(candidateLimit);
      if (error) throw error;
      const rows = (products ?? []) as ProductRow[];
      productIds = rows.map((p) => p.id);
      productMap = new Map(rows.map((p) => [p.id, p]));
    }

    // 2) Query variants — vừa khớp trực tiếp (sku/barcode/name) vừa nằm trong productIds
    let matchedRows: VariantRow[] = [];
    if (words.length > 0) {
      const compactTerm = words.join(" ");
      let q = supabase
        .from("product_variants")
        .select("id,product_id,sku,barcode,name,selling_price,is_active,specs,attributes")
        .eq("is_active", true)
        .limit(Math.min(200, Math.max(limit * 3, 60)));
      const orParts: string[] = [
        `sku.ilike.%${compactTerm}%`,
        `barcode.ilike.%${compactTerm}%`,
        `name.ilike.%${compactTerm}%`,
      ];
      if (productIds.length > 0) {
        orParts.push(`product_id.in.(${productIds.join(",")})`);
      }
      q = q.or(orParts.join(","));
      const { data: variants, error: vErr } = await q;
      if (vErr) throw vErr;
      matchedRows = (variants ?? []) as VariantRow[];
    } else if (productIds.length > 0) {
      const { data: variants, error: vErr } = await supabase
        .from("product_variants")
        .select("id,product_id,sku,barcode,name,selling_price,is_active,specs,attributes")
        .in("product_id", productIds)
        .eq("is_active", true);
      if (vErr) throw vErr;
      matchedRows = (variants ?? []) as VariantRow[];
    }
    const matchedIds = new Set(matchedRows.map((v) => v.id));

    // 3) Lấy thông tin product cho các variant chưa có trong productMap
    const missingProductIds = [
      ...new Set(
        matchedRows
          .map((v) => v.product_id)
          .filter((id): id is string => Boolean(id) && !productMap.has(id!)),
      ),
    ];
    if (missingProductIds.length > 0) {
      const { data: extraProducts, error: pErr } = await supabase
        .from("products")
        .select("id,name,thumbnail_url,status,created_at")
        .in("id", missingProductIds);
      if (pErr) throw pErr;
      for (const p of (extraProducts ?? []) as ProductRow[]) productMap.set(p.id, p);
    }

    // 4) Gộp thêm các variant "anh em" của product đã khớp (chỉ cần khi search, browse đã lấy đủ)
    let siblingRows: VariantRow[] = [];
    if (words.length > 0) {
      const matchedProductIds = [
        ...new Set(matchedRows.map((v) => v.product_id).filter((id): id is string => Boolean(id))),
      ];
      if (matchedProductIds.length > 0) {
        const { data: siblings, error: sibErr } = await supabase
          .from("product_variants")
          .select("id,product_id,sku,barcode,name,selling_price,is_active,specs,attributes")
          .in("product_id", matchedProductIds)
          .eq("is_active", true);
        if (sibErr) throw sibErr;
        siblingRows = (siblings ?? []) as VariantRow[];
      }
    }

    const allRows: VariantRow[] = [
      ...matchedRows,
      ...siblingRows.filter((s) => !matchedIds.has(s.id)),
    ];

    // 5) Lấy tồn kho cho các variant — chỉ trong kho của cửa hàng đang chọn (nếu có shop_id)
    const variantIds = allRows.map((v) => v.id);
    const stockByVariant = new Map<string, number>();
    const skipStockQuery = shopWarehouseIds !== null && shopWarehouseIds.length === 0;
    if (variantIds.length > 0 && !skipStockQuery) {
      const CHUNK = 200;
      for (let i = 0; i < variantIds.length; i += CHUNK) {
        const slice = variantIds.slice(i, i + CHUNK);
        let stockQuery = supabase
          .from("stock_levels")
          .select("product_variant_id,available_qty")
          .in("product_variant_id", slice);
        if (shopWarehouseIds !== null) {
          stockQuery = stockQuery.in("warehouse_id", shopWarehouseIds);
        }
        const { data: stocks, error: sErr } = await stockQuery;
        if (sErr) throw sErr;
        for (const s of (stocks ?? []) as StockRow[]) {
          if (!s.product_variant_id) continue;
          stockByVariant.set(
            s.product_variant_id,
            (stockByVariant.get(s.product_variant_id) ?? 0) + (s.available_qty ?? 0),
          );
        }
      }
    }

    // 6) Đếm số biến thể active của từng product từ allRows (đã đủ toàn bộ sibling)
    const variantCountByProduct = new Map<string, number>();
    for (const v of allRows) {
      if (!v.product_id) continue;
      variantCountByProduct.set(
        v.product_id,
        (variantCountByProduct.get(v.product_id) ?? 0) + 1,
      );
    }

    const toHit = (v: VariantRow): PosHit => {
      const product = v.product_id ? productMap.get(v.product_id) ?? null : null;
      const productName = product?.name ?? null;
      const variantName = v.name;
      const displayName =
        [productName, variantName].filter(Boolean).join(" — ") || v.sku || "Sản phẩm";
      return {
        variant_id: v.id,
        product_id: v.product_id,
        display_name: displayName,
        product_name: productName,
        variant_name: variantName,
        sku: v.sku,
        barcode: v.barcode,
        thumbnail_url: product?.thumbnail_url ?? null,
        selling_price: Number(v.selling_price ?? 0),
        stock: stockByVariant.get(v.id) ?? 0,
        specs: extractQuickSpecs(mergeSpecSources(v.specs, v.attributes)),
        variant_count: v.product_id ? (variantCountByProduct.get(v.product_id) ?? 1) : 1,
        matched: matchedIds.has(v.id),
      };
    };

    const rawItems: PosHit[] = allRows.map(toHit);

    // 7) Gom theo product — 1 product = 1 nhóm
    const groups = new Map<string, PosGroup>();
    for (const hit of rawItems) {
      const key = hit.product_id ?? `__variant__${hit.variant_id}`;
      const product = hit.product_id ? productMap.get(hit.product_id) : undefined;
      const existing = groups.get(key);
      if (!existing) {
        groups.set(key, {
          product_id: hit.product_id,
          product_name: hit.product_name,
          thumbnail_url: hit.thumbnail_url,
          created_at: product?.created_at ?? null,
          variant_count: hit.variant_count,
          min_price: hit.selling_price,
          max_price: hit.selling_price,
          total_stock: hit.stock,
          variants: [hit],
        });
        continue;
      }
      existing.variants.push(hit);
      if (hit.selling_price > 0) {
        existing.min_price =
          existing.min_price > 0 ? Math.min(existing.min_price, hit.selling_price) : hit.selling_price;
        existing.max_price = Math.max(existing.max_price, hit.selling_price);
      }
      existing.total_stock += hit.stock;
    }

    const groupList = [...groups.values()];
    for (const g of groupList) {
      // Trong nhóm: còn hàng lên đầu → khớp từ khoá → giá tăng dần.
      g.variants.sort((a, b) => {
        const aOut = a.stock <= 0 ? 1 : 0;
        const bOut = b.stock <= 0 ? 1 : 0;
        if (aOut !== bOut) return aOut - bOut;
        if (a.matched !== b.matched) return a.matched ? -1 : 1;
        return a.selling_price - b.selling_price;
      });
    }

    // 8) LUÔN xếp: CÒN HÀNG lên đầu → HẾT HÀNG xuống cuối;
    //    trong cùng nhóm xếp MÁY MỚI NHẤT (created_at DESC) lên đầu.
    groupList.sort((a, b) => {
      const aOut = a.total_stock <= 0 ? 1 : 0;
      const bOut = b.total_stock <= 0 ? 1 : 0;
      if (aOut !== bOut) return aOut - bOut;

      const at = a.created_at ? new Date(a.created_at).getTime() : 0;
      const bt = b.created_at ? new Date(b.created_at).getTime() : 0;
      if (at !== bt) return bt - at;

      const aName = a.product_name ?? a.variants[0]?.display_name ?? "";
      const bName = b.product_name ?? b.variants[0]?.display_name ?? "";
      return aName.localeCompare(bName, "vi");
    });

    const slicedGroups = groupList.slice(0, limit);
    const items = slicedGroups.flatMap((g) => g.variants);

    return ok({ items, groups: slicedGroups, total: slicedGroups.length });
  } catch (e) {
    return handleError(e);
  }
}
