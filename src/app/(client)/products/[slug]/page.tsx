/**
 * Trang chi tiết sản phẩm — kết hợp:
 *   - Gallery + ProductInfo (tự có animation riêng)
 *   - Tabs mô tả / thông số / chính sách (với underline accent động)
 *   - Related products
 *   - ScrollProgressBar (top bar fill theo cuộn trang)
 *
 * Mỗi section được Reveal-animate khi user cuộn tới.
 */

import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getPublicProductsCache,
  setPublicProductsCache,
} from "@/lib/cache/public-products-cache";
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
import { StoreMapSection } from "@/components/client/shared/store-map-section";
import type { ProductWithVariants } from "@/components/client/product/types";
import { ShieldCheck, CreditCard, Wrench } from "lucide-react";

export const revalidate = 60;

const getProductBySlug = cache(async (slug: string): Promise<ProductWithVariants | null> => {
  const cacheKey = `ssr:product:${slug}`;
  const cached = getPublicProductsCache<ProductWithVariants>(cacheKey);
  if (cached) return cached;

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

  // Chạy song song 4 truy vấn độc lập thay vì nối đuôi nhau
  const [brandRes, categoryRes, variantsRes, giftLinksRes] = await Promise.all([
    product.brand_id
      ? supabase.from("brands").select("id, name").eq("id", product.brand_id).maybeSingle()
      : Promise.resolve({ data: null }),
    product.category_id
      ? supabase.from("categories").select("id, name").eq("id", product.category_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("product_variants")
      .select("id, sku, name, attributes, specs, selling_price, cost_price, weight, is_active")
      .eq("product_id", product.id)
      .order("selling_price", { ascending: true }),
    supabase
      .from("product_gifts")
      .select("gift_product_id")
      .eq("product_id", product.id),
  ]);

  const brand: { id: string; name: string } | null = brandRes.data ?? null;
  const category: { id: string; name: string } | null = categoryRes.data ?? null;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const variants: any[] = variantsRes.data ?? [];
  const activeVariants = variants.filter((v: { is_active?: boolean | null }) => v.is_active !== false);

  const giftIds = (giftLinksRes.data ?? [])
    .map((r: { gift_product_id: string | null }) => r.gift_product_id)
    .filter((id: string | null): id is string => Boolean(id));

  // Chạy song song tồn kho + chi tiết quà tặng
  const [stocksRes, giftRowsRes] = await Promise.all([
    activeVariants.length > 0
      ? supabase
          .from("stock_levels")
          .select("product_variant_id, available_qty")
          .in("product_variant_id", activeVariants.map((v: { id: string }) => v.id))
      : Promise.resolve({ data: [] }),
    giftIds.length > 0
      ? supabase
          .from("products")
          .select("id, name, slug, thumbnail_url")
          .in("id", giftIds)
      : Promise.resolve({ data: [] }),
  ]);

  const stockByVariant = new Map<string, number>();
  for (const s of (stocksRes.data ?? []) as { product_variant_id: string | null; available_qty: number | null }[]) {
    if (!s.product_variant_id) continue;
    stockByVariant.set(s.product_variant_id, (stockByVariant.get(s.product_variant_id) ?? 0) + (s.available_qty ?? 0));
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

  let gifts: { id: string; name: string; slug: string | null; thumbnail_url: string | null }[] = [];
  if (giftIds.length > 0) {
    const giftMap = new Map(
      ((giftRowsRes.data ?? []) as { id: string; name: string; slug: string | null; thumbnail_url: string | null }[]).map(
        (g) => [g.id, g],
      ),
    );
    gifts = giftIds
      .map((id: string) => giftMap.get(id))
      .filter((g: { id: string; name: string; slug: string | null; thumbnail_url: string | null } | undefined): g is { id: string; name: string; slug: string | null; thumbnail_url: string | null } => Boolean(g));
  }

  const result: ProductWithVariants = {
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

  setPublicProductsCache(cacheKey, result);
  return result;
});

async function getRelatedProducts(
  categoryId: string | null,
  excludeId: string,
): Promise<{ id: string; name: string; slug: string; price: number; thumbnail_url: string | null }[]> {
  if (!categoryId) return [];
  const cacheKey = `ssr:related:${categoryId}:${excludeId}`;
  const cached = getPublicProductsCache<
    { id: string; name: string; slug: string; price: number; thumbnail_url: string | null }[]
  >(cacheKey);
  if (cached) return cached;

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

  const related = data
    .filter((p: { id: string }) => inStockProducts.has(p.id))
    .slice(0, 8)
    .map((p: { id: string; name: string; slug: string | null; thumbnail_url: string | null }) => ({
      id: p.id,
      name: p.name,
      slug: p.slug ?? "",
      price: priceMap.get(p.id) ?? 0,
      thumbnail_url: p.thumbnail_url,
    }));

  setPublicProductsCache(cacheKey, related);
  return related;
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

  const firstSpecs = (product.variants?.[0]?.specs ?? {}) as Record<string, string>;
  const specSummaryParts = ["cpu", "ram", "ssd", "storage", "gpu", "vga", "display", "screen"]
    .map((k) => {
      const entry = Object.entries(firstSpecs).find(([sk]) => sk.toLowerCase().includes(k));
      return entry?.[1]?.trim();
    })
    .filter((v, idx, arr): v is string => Boolean(v) && arr.indexOf(v) === idx)
    .slice(0, 4);
  const specSummary = specSummaryParts.join(" · ");

  const infoParts = [
    priceText,
    stockText,
    specSummary || null,
    productBrand ? `Hãng: ${productBrand}` : null,
  ].filter(Boolean) as string[];
  const baseInfo = infoParts.join(" · ");
  const description = rawDesc
    ? `${baseInfo} · ${rawDesc}`.slice(0, 240)
    : `${baseInfo}. Mua ${product.name} tại ${brandName} Cần Thơ — bao test 7 ngày, trả góp 0%, bảo hành uy tín.`.slice(
        0,
        240,
      );

  const keywords = [
    product.name,
    `${product.name} Cần Thơ`,
    `mua ${product.name}`,
    productBrand ? `laptop ${productBrand} Cần Thơ` : null,
    product.category?.name ?? null,
    ...specSummaryParts,
    "laptop cũ Cần Thơ",
    "trả góp 0%",
    brandName,
  ].filter((k): k is string => Boolean(k));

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
    title: `${product.name} - Giá Tốt Tại Cần Thơ`,
    description,
    keywords,
    alternates: { canonical: productUrl },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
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

  const [related, shop] = await Promise.all([
    getRelatedProducts(product.category?.id ?? null, product.id),
    getShopInfoForRequest(),
  ]);

  const hasSpecs = (product.variants?.[0]?.specs &&
    Object.values(product.variants[0].specs as Record<string, string>).some((v) => v?.trim())) as boolean | undefined;
  const inStock = product.variants.length > 0;
  const firstSku = product.variants[0]?.sku ?? undefined;

  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const productUrl = `${baseUrl}/products/${product.slug}`;

  const priceValidUntil = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const rawSpecsObj = (product.variants?.[0]?.specs ?? {}) as Record<string, string>;
  const additionalProperty = Object.entries(rawSpecsObj)
    .filter(([, v]) => typeof v === "string" && v.trim().length > 0)
    .slice(0, 10)
    .map(([name, value]) => ({
      "@type": "PropertyValue",
      name,
      value: value.trim(),
    }));
  const isNewCondition =
    /\bnew\s*100%|\bmới\s*100%|\bseal\b/i.test(product.name) ||
    (product.tags ?? []).some((t) => /moi-100|brand-new/i.test(t));

  // Structured data — Product + BreadcrumbList (chuẩn Google Merchant & Rich Results)
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: product.images.map((i) => i.url),
    description:
      product.short_description?.trim() ||
      (product.description ? product.description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 300) : product.name),
    ...(product.brand ? { brand: { "@type": "Brand", name: product.brand.name } } : {}),
    ...(firstSku ? { sku: firstSku, mpn: firstSku } : {}),
    ...(product.category ? { category: product.category.name } : {}),
    ...(additionalProperty.length > 0 ? { additionalProperty } : {}),
    ...(product.price != null && product.price > 0
      ? {
          offers: {
            "@type": "Offer",
            url: productUrl,
            priceCurrency: "VND",
            price: product.price,
            priceValidUntil,
            itemCondition: isNewCondition
              ? "https://schema.org/NewCondition"
              : "https://schema.org/UsedCondition",
            availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            seller: { "@type": "Organization", name: shop.name },
            hasMerchantReturnPolicy: {
              "@type": "MerchantReturnPolicy",
              applicableCountry: "VN",
              returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
              merchantReturnDays: 7,
              returnMethod: "https://schema.org/ReturnInStore",
              returnFees: "https://schema.org/FreeReturn",
            },
            shippingDetails: {
              "@type": "OfferShippingDetails",
              shippingRate: {
                "@type": "MonetaryAmount",
                value: 0,
                currency: "VND",
              },
              shippingDestination: {
                "@type": "DefinedRegion",
                addressCountry: "VN",
              },
              deliveryTime: {
                "@type": "ShippingDeliveryTime",
                handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
                transitTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 3, unitCode: "DAY" },
              },
            },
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
    <div className="min-h-screen bg-[#f6f9fd] dark:bg-background">
      <div className="container relative overflow-x-clip py-4 pb-24 sm:py-6 sm:pb-28 lg:py-7 lg:pb-14">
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
        <Reveal variant="fade-up" duration={450}>
          <div className="mb-3 sm:mb-4">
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
          </div>
        </Reveal>

        {/* Main Showcase Card */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-[0_6px_28px_-12px_rgba(15,23,42,0.06)] dark:border-border dark:bg-card sm:p-6 lg:p-8">
          <div className="grid gap-6 sm:gap-8 lg:grid-cols-2 lg:items-start lg:gap-10">
            <Reveal variant="fade-left" duration={600} className="lg:sticky lg:top-20">
              <ProductGallery images={product.images} productName={product.name} />
            </Reveal>
            <Reveal variant="fade-right" duration={600} delay={100}>
              <ProductInfo product={product} consultPhone={shop.phone} />
            </Reveal>
          </div>
        </div>

        {/* 3-Item Quick Trust Strip */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            {
              icon: ShieldCheck,
              title: "Bao test 7 ngày đổi trả",
              sub: "Kiểm tra trực tiếp phần cứng, hoàn tiền / đổi máy nếu có lỗi",
              accent: "bg-emerald-50 text-emerald-600",
            },
            {
              icon: CreditCard,
              title: "Trả góp 0% · Duyệt 15 phút",
              sub: "Hỗ trợ thẻ tín dụng & CCCD, thủ tục nhanh gọn tại Cần Thơ",
              accent: "bg-sky-50 text-sky-600",
            },
            {
              icon: Wrench,
              title: "Cài đặt & vệ sinh trọn đời",
              sub: "Miễn phí cài Windows, phần mềm và hỗ trợ nâng cấp RAM/SSD",
              accent: "bg-blue-50 text-blue-600",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.03)] dark:border-border dark:bg-card"
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.accent}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-bold text-slate-900 dark:text-foreground">
                    {item.title}
                  </p>
                  <p className="text-[11.5px] text-slate-500 dark:text-muted-foreground">
                    {item.sub}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Detail tabs inside elevated white card */}
        <Reveal variant="fade-up" duration={600}>
          <div className="mt-6 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-[0_4px_20px_-10px_rgba(15,23,42,0.05)] dark:border-border dark:bg-card sm:mt-8 sm:p-6 lg:p-8">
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
        <Reveal variant="fade-up" duration={600}>
          <div className="mt-8 sm:mt-12">
            <RelatedProducts products={related} />
          </div>
        </Reveal>

        {/* Store Map */}
        <div className="mt-8 sm:mt-10">
          <StoreMapSection
            contained={false}
            title="Xem & trải nghiệm máy trực tiếp tại cửa hàng"
            subtitle="Ghé trực tiếp cửa hàng để test màn hình, bàn phím, pin và nhận tư vấn cấu hình phù hợp."
          />
        </div>
      </div>
    </div>
  );
}
