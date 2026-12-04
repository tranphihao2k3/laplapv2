import { createAdminClient } from "@/lib/supabase/admin";
import { kindForProduct } from "@/lib/product-kind";
import { mergeVariants, type VariantForMerge } from "@/lib/products/merge-variant-specs";
import {
  getPublicProductsCache,
  setPublicProductsCache,
} from "@/lib/cache/public-products-cache";
import type { PublicProduct } from "@/components/client/home/use-home-data";

type CategoryRow = {
  id: string;
  slug: string | null;
  name: string | null;
  parent_id: string | null;
};

type ProductRow = {
  id: string;
  name: string;
  slug: string | null;
  thumbnail_url: string | null;
  images: string[] | null;
  created_at: string | null;
  brand_id: string | null;
  category_id: string | null;
  tags: string[] | null;
};

/**
 * Lấy danh sách laptop mới nhất còn hàng trực tiếp trên Server (dùng cho SSR/ISR Trang chủ).
 * Kết hợp in-memory cache 60s để TTFB cực thấp.
 */
export async function getHomeInitialLaptops(limit = 12): Promise<PublicProduct[]> {
  const cacheKey = `ssr:home:laptops:${limit}`;
  const cached = getPublicProductsCache<PublicProduct[]>(cacheKey);
  if (cached) return cached;

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const supabase = createAdminClient() as any;

    const [{ data: catRows }, { data: prodRows }] = await Promise.all([
      supabase.from("categories").select("id,slug,name,parent_id"),
      supabase
        .from("products")
        .select("id,name,slug,thumbnail_url,images,created_at,brand_id,category_id,tags")
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(80),
    ]);

    const categories = (catRows ?? []) as CategoryRow[];
    const products = (prodRows ?? []) as ProductRow[];
    if (products.length === 0) return [];

    const catById = new Map(categories.map((c) => [c.id, c]));
    const isLaptopCategory = (categoryId: string | null) => {
      if (!categoryId) return true;
      const cat = catById.get(categoryId);
      if (!cat) return true;
      const parentSlug = cat.parent_id ? catById.get(cat.parent_id)?.slug ?? null : null;
      return kindForProduct({ parentSlug, slug: cat.slug ?? "" }) === "laptop";
    };

    const laptops = products.filter((p) => {
      const tags = p.tags ?? [];
      if (tags.includes("qua-tang") || tags.includes("combo")) return false;
      return isLaptopCategory(p.category_id);
    });
    if (laptops.length === 0) return [];

    const laptopIds = laptops.map((p) => p.id);
    const { data: varRows } = await supabase
      .from("product_variants")
      .select("id,product_id,selling_price,specs,is_active")
      .in("product_id", laptopIds);

    const variants = ((varRows ?? []) as VariantForMerge[]).filter(
      (v) => v.is_active !== false,
    );
    const variantIds = variants.map((v) => v.id).filter(Boolean);

    const stockByVariant = new Map<string, number>();
    if (variantIds.length > 0) {
      const { data: stockRows } = await supabase
        .from("stock_levels")
        .select("product_variant_id,available_qty")
        .in("product_variant_id", variantIds);
      for (const s of (stockRows ?? []) as { product_variant_id: string | null; available_qty: number | null }[]) {
        if (!s.product_variant_id) continue;
        stockByVariant.set(
          s.product_variant_id,
          (stockByVariant.get(s.product_variant_id) ?? 0) + Number(s.available_qty ?? 0),
        );
      }
    }

    const { minPrice, specs: specsByProduct } = mergeVariants(variants);

    const stockByProduct = new Map<string, number>();
    for (const v of variants) {
      if (!v.product_id) continue;
      stockByProduct.set(
        v.product_id,
        (stockByProduct.get(v.product_id) ?? 0) + (stockByVariant.get(v.id) ?? 0),
      );
    }

    const result: PublicProduct[] = [];
    for (const p of laptops) {
      const totalStock = stockByProduct.get(p.id) ?? 0;
      if (totalStock <= 0) continue;

      const price = minPrice.get(p.id) ?? 0;
      if (price <= 0) continue;

      const img =
        p.thumbnail_url ||
        (Array.isArray(p.images) && p.images.length > 0 ? p.images[0] : undefined);

      result.push({
        id: p.id,
        name: p.name,
        slug: p.slug ?? p.id,
        image: img ?? undefined,
        price,
        createdAt: p.created_at,
        brandId: p.brand_id,
        categoryId: p.category_id,
        specs: specsByProduct.get(p.id) ?? {},
        inStock: true,
        stockQty: totalStock,
        kind: "laptop",
      });

      if (result.length >= limit) break;
    }

    setPublicProductsCache(cacheKey, result);
    return result;
  } catch (err) {
    console.warn("[getHomeInitialLaptops] failed:", err);
    return [];
  }
}
