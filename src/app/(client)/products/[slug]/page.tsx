/**
 * Trang chi tiết sản phẩm — kết hợp:
 *   - Gallery + ProductInfo (tự có animation riêng)
 *   - Tabs mô tả / thông số / chính sách (với underline accent động)
 *   - Related products
 *   - ScrollProgressBar (top bar fill theo cuộn trang)
 *
 * Mỗi section được Reveal-animate khi user cuộn tới.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getShopInfoForRequest, getBrandNameForRequest } from "@/lib/request-shop";
import { env } from "@/lib/env";
import { formatCurrency } from "@/lib/utils";
import { Breadcrumb } from "@/components/client/product/breadcrumb";
import { ProductGallery } from "@/components/client/product/product-gallery";
import { ProductInfo } from "@/components/client/product/product-info";
import { ProductSpecs } from "@/components/client/product/product-specs";
import { ProductDescription } from "@/components/client/product/product-description";
import { WarrantyPolicy } from "@/components/client/product/warranty-policy";
import { RelatedProducts } from "@/components/client/product/related-products";
import { ProductTabs } from "@/components/client/product/product-tabs";
import { Reveal } from "@/components/client/home/reveal";
import { ScrollProgressBar } from "@/components/client/product/scroll-progress-bar";
import type { ProductWithVariants } from "@/components/client/product/types";

async function getProductBySlug(slug: string): Promise<ProductWithVariants | null> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createAdminClient() as any;

  const { data: product } = await supabase
    .from("products")
    .select(
      "id, name, slug, short_description, description, thumbnail_url, images, status, tags, updated_at, brand_id, category_id",
    )
    .eq("slug", slug)
    .eq("status", "active")
    .maybeSingle();
  if (!product) return null;

  let brand: { id: string; name: string } | null = null;
  if (product.brand_id) {
    const { data: b } = await supabase.from("brands").select("id, name").eq("id", product.brand_id).maybeSingle();
    if (b) brand = b;
  }
  let category: { id: string; name: string } | null = null;
  if (product.category_id) {
    const { data: c } = await supabase.from("categories").select("id, name").eq("id", product.category_id).maybeSingle();
    if (c) category = c;
  }

  const { data: rawVariants } = await supabase
    .from("product_variants")
    .select("id, sku, name, attributes, specs, selling_price, cost_price, weight, is_active")
    .eq("product_id", product.id)
    .order("selling_price", { ascending: true });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const variants: any[] = rawVariants ?? [];
  const activeVariants = variants.filter((v: { is_active?: boolean | null }) => v.is_active !== false);

  // Fetch stock levels for active variants.
  const stockByVariant = new Map<string, number>();
  if (activeVariants.length > 0) {
    const { data: rawStocks } = await supabase
      .from("stock_levels")
      .select("product_variant_id, available_qty")
      .in("product_variant_id", activeVariants.map((v: { id: string }) => v.id));
    for (const s of (rawStocks ?? []) as { product_variant_id: string | null; available_qty: number | null }[]) {
      if (!s.product_variant_id) continue;
      stockByVariant.set(s.product_variant_id, (stockByVariant.get(s.product_variant_id) ?? 0) + (s.available_qty ?? 0));
    }
  }

  // Gallery: ưu tiên mảng images, fallback về thumbnail_url.
  const galleryUrls: string[] = Array.isArray(product.images) && product.images.length > 0
    ? (product.images as string[]).filter(Boolean)
    : product.thumbnail_url
      ? [product.thumbnail_url]
      : [];
  const images: { url: string; alt: string }[] = galleryUrls.map((url, idx) => ({
    url,
    alt: idx === 0 ? product.name : `${product.name} - Ảnh ${idx + 1}`,
  }));

  // Giá thấp nhất trong các variant active. Bỏ qua giá <= 0 (placeholder trong DB)
  // để product.price không bị kéo về 0 → khối giá hiện "Liên hệ" thay vì "0 ₫".
  const price =
    activeVariants.length > 0
      ? Math.min(
          ...activeVariants
            .map((v: { selling_price?: number | null }) =>
              v.selling_price != null && v.selling_price > 0 ? v.selling_price : Infinity,
            ),
        )
      : null;

  // Lấy danh sách quà tặng kèm từ bảng product_gifts
  let gifts: { id: string; name: string; slug: string | null; thumbnail_url: string | null }[] = [];
  const { data: giftLinks } = await supabase
    .from("product_gifts")
    .select("gift_product_id")
    .eq("product_id", product.id);
  const giftIds = (giftLinks ?? [])
    .map((r: { gift_product_id: string | null }) => r.gift_product_id)
    .filter((id: string | null): id is string => Boolean(id));
  if (giftIds.length > 0) {
    const { data: giftRows } = await supabase
      .from("products")
      .select("id, name, slug, thumbnail_url")
      .in("id", giftIds);
    const giftMap = new Map(
      ((giftRows ?? []) as { id: string; name: string; slug: string | null; thumbnail_url: string | null }[]).map(
        (g) => [g.id, g],
      ),
    );
    gifts = giftIds
      .map((id: string) => giftMap.get(id))
      .filter((g: { id: string; name: string; slug: string | null; thumbnail_url: string | null } | undefined): g is { id: string; name: string; slug: string | null; thumbnail_url: string | null } => Boolean(g));
  }

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    short_description: product.short_description,
    description: product.description,
    thumbnail_url: product.thumbnail_url,
    status: product.status,
    tags: product.tags,
    updated_at: product.updated_at,
    price: Number.isFinite(price) ? price : null,
    brand,
    category,
    variants: activeVariants.map((v) => ({
      id: v.id,
      sku: v.sku,
      name: v.name,
      attributes: v.attributes as Record<string, string> | null,
      specs: v.specs as Record<string, string> | null,
      selling_price: v.selling_price,
      cost_price: v.cost_price,
      weight: v.weight,
      is_active: v.is_active,
      stock_qty: stockByVariant.get(v.id) ?? 0,
    })),
    images,
    gifts,
  };
}

async function getRelatedProducts(
  categoryId: string | null,
  excludeId: string,
): Promise<{ id: string; name: string; slug: string; price: number; thumbnail_url: string | null }[]> {
  if (!categoryId) return [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createAdminClient() as any;

  const { data } = await supabase
    .from("products")
    .select("id, name, slug, thumbnail_url")
    .eq("category_id", categoryId)
    .neq("id", excludeId)
    .eq("status", "active")
    .limit(24);

  if (!data || data.length === 0) return [];

  const { data: rawAllVariants } = await supabase
    .from("product_variants")
    .select("id, product_id, selling_price")
    .in(
      "product_id",
      data.map((p: { id: string }) => p.id),
    )
    .is("is_active", true);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const allVariants: any[] = rawAllVariants ?? [];
  const variantIds = allVariants.map((v) => v.id as string).filter(Boolean);

  // Chỉ giữ các sản phẩm còn tồn kho (available_qty > 0)
  const inStockProducts = new Set<string>();
  if (variantIds.length > 0) {
    const { data: stocks } = await supabase
      .from("stock_levels")
      .select("product_variant_id, available_qty")
      .in("product_variant_id", variantIds);

    const qtyByVariant = new Map<string, number>();
    for (const s of (stocks ?? []) as { product_variant_id: string | null; available_qty: number | null }[]) {
      if (!s.product_variant_id) continue;
      qtyByVariant.set(
        s.product_variant_id,
        (qtyByVariant.get(s.product_variant_id) ?? 0) + Number(s.available_qty ?? 0),
      );
    }

    for (const v of allVariants) {
      if ((qtyByVariant.get(v.id) ?? 0) > 0 && v.product_id) {
        inStockProducts.add(v.product_id as string);
      }
    }
  }

  const priceMap = new Map<string, number>();
  for (const v of allVariants) {
    // Bỏ qua giá <= 0 — variant chưa nhập giá không được kéo min-price về 0.
    if (v.selling_price == null || v.selling_price <= 0) continue;
    const current = priceMap.get(v.product_id) ?? Infinity;
    if (v.selling_price < current) {
      priceMap.set(v.product_id, v.selling_price);
    }
  }

  return data
    .filter((p: { id: string }) => inStockProducts.has(p.id))
    .slice(0, 8)
    .map((p: { id: string; name: string; slug: string | null; thumbnail_url: string | null }) => ({
      id: p.id,
      name: p.name,
      slug: p.slug ?? "",
      price: priceMap.get(p.id) ?? 0,
      thumbnail_url: p.thumbnail_url,
    }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    return { title: "Không tìm thấy sản phẩm" };
  }

  const brandName = await getBrandNameForRequest();
  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const productUrl = `${baseUrl}/products/${product.slug}`;

  const rawDesc =
    product.short_description?.trim() ||
    (product.description ? product.description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "");

  const hasPrice = product.price != null && product.price > 0;
  const priceText = hasPrice ? `Giá: ${formatCurrency(product.price as number)}` : "Giá: Liên hệ";
  const inStock = product.variants.length > 0;
  const stockText = inStock ? "Còn hàng" : "Hết hàng";
  const productBrand = product.brand?.name;

  const infoParts = [priceText, stockText, productBrand ? `Hãng: ${productBrand}` : null].filter(
    Boolean,
  ) as string[];
  const baseInfo = infoParts.join(" · ");
  const description = rawDesc
    ? `${baseInfo} · ${rawDesc}`.slice(0, 220)
    : `${baseInfo}. Mua ${product.name} chính hãng tại ${brandName}, bảo hành uy tín.`.slice(0, 220);

  const toAbsoluteUrl = (url: string) => {
    if (/^https?:\/\//i.test(url)) return url;
    return `${baseUrl}${url.startsWith("/") ? "" : "/"}${url}`;
  };

  // Ưu tiên ảnh đại diện (thumbnail) cho preview link, fallback ảnh đầu tiên trong gallery.
  const primaryImage = product.thumbnail_url || product.images[0]?.url || null;
  const ogImageUrl = primaryImage ? toAbsoluteUrl(primaryImage) : null;
  const ogImages = ogImageUrl
    ? [{ url: ogImageUrl, alt: product.name, width: 1200, height: 630 }]
    : undefined;

  const other: Record<string, string> = {};
  if (hasPrice) {
    other["product:price:amount"] = String(product.price);
    other["product:price:currency"] = "VND";
    other["og:price:amount"] = String(product.price);
    other["og:price:currency"] = "VND";
  }
  other["product:availability"] = inStock ? "in stock" : "out of stock";
  if (productBrand) other["product:brand"] = productBrand;

  return {
    title: product.name,
    description,
    alternates: { canonical: productUrl },
    openGraph: {
      title: `${product.name} | ${brandName}`,
      description,
      url: productUrl,
      siteName: brandName,
      locale: "vi_VN",
      type: "website",
      images: ogImages,
    },
    twitter: {
      card: ogImageUrl ? "summary_large_image" : "summary",
      title: `${product.name} - ${priceText}`,
      description,
      images: ogImageUrl ? [ogImageUrl] : undefined,
    },
    other,
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const related = await getRelatedProducts(product.category?.id ?? null, product.id);
  const shop = await getShopInfoForRequest();

  const hasSpecs = (product.variants?.[0]?.specs &&
    Object.values(product.variants[0].specs as Record<string, string>).some((v) => v?.trim())) as boolean | undefined;
  const inStock = product.variants.length > 0;
  const firstSku = product.variants[0]?.sku ?? undefined;

  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const productUrl = `${baseUrl}/products/${product.slug}`;

  // Structured data — Product + BreadcrumbList (chuẩn SEO Google Rich Results)
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: product.images.map((i) => i.url),
    description:
      product.short_description?.trim() ||
      (product.description ? product.description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 300) : product.name),
    ...(product.brand ? { brand: { "@type": "Brand", name: product.brand.name } } : {}),
    ...(firstSku ? { sku: firstSku } : {}),
    ...(product.category ? { category: product.category.name } : {}),
    ...(product.price != null
      ? {
          offers: {
            "@type": "Offer",
            url: productUrl,
            priceCurrency: "VND",
            price: product.price,
            availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            seller: { "@type": "Organization", name: shop.name },
          },
        }
      : {}),
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Trang chủ", item: baseUrl },
      { "@type": "ListItem", position: 2, name: "Sản phẩm", item: `${baseUrl}/products` },
      ...(product.category
        ? [
            {
              "@type": "ListItem",
              position: 3,
              name: product.category.name,
              item: `${baseUrl}/products?category=${product.category.id}`,
            },
          ]
        : []),
      {
        "@type": "ListItem",
        position: product.category ? 4 : 3,
        name: product.name,
        item: productUrl,
      },
    ],
  };

  return (
    <div className="container relative overflow-x-clip py-4 pb-24 sm:py-6 sm:pb-28 lg:py-8 lg:pb-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      {/* Top scroll progress bar */}
      <ScrollProgressBar />

      {/* Breadcrumb */}
      <Reveal variant="fade-up" duration={500}>
        <Breadcrumb
          items={[
            { label: "Trang chủ", href: "/" },
            { label: "Sản phẩm", href: "/products" },
            ...(product.category
              ? [{ label: product.category.name, href: `/products?category=${product.category.id}` }]
              : []),
            { label: product.name },
          ]}
        />
      </Reveal>

      {/* Main section */}
      <div className="mt-3 grid gap-5 sm:mt-7 sm:gap-8 lg:grid-cols-2 lg:items-start lg:gap-12">
        <Reveal variant="fade-left" duration={700} className="lg:sticky lg:top-20">
          <ProductGallery images={product.images} productName={product.name} />
        </Reveal>
        <Reveal variant="fade-right" duration={700} delay={150}>
          <ProductInfo product={product} consultPhone={shop.phone} />
        </Reveal>
      </div>

      {/* Detail tabs — sticky trên mobile */}
      <Reveal variant="fade-up" duration={700}>
        <div className="mt-10 sm:mt-20">
          <ProductTabs
            hasSpecs={!!hasSpecs}
            description={
              <ProductDescription
                description={product.description}
                shortDescription={product.short_description}
                productName={product.name}
                specs={product.variants?.[0]?.specs as Record<string, string> | null}
              />
            }
            specs={hasSpecs ? <ProductSpecs product={product} /> : null}
            policy={<WarrantyPolicy />}
          />
        </div>
      </Reveal>

      {/* Related products */}
      <Reveal variant="fade-up" duration={700}>
        <div className="mt-12 sm:mt-24">
          <RelatedProducts products={related} />
        </div>
      </Reveal>
    </div>
  );
}
