import type { Metadata } from "next";
import { HeroSection } from "@/components/client/home/hero-section";
import { FlashSale } from "@/components/client/home/flash-sale";
import { FeaturedProducts } from "@/components/client/home/featured-products";
import { ProductSection } from "@/components/client/home/product-section";
import { BestSellers } from "@/components/client/home/best-sellers";
import { PriceRangeSection } from "@/components/client/home/price-range-section";
import { ServiceCards } from "@/components/client/home/service-cards";
import { Testimonials } from "@/components/client/home/testimonials";
import { ContactCta } from "@/components/client/home/contact-cta";
import { StoreMapSection } from "@/components/client/shared/store-map-section";
import { getHomeInitialLaptops } from "@/lib/home/get-home-initial-data";
import { getStoreInfoForRequest } from "@/lib/request-shop";
import { env } from "@/lib/env";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const store = await getStoreInfoForRequest();
  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const hasCanTho = /cần thơ|can tho/i.test(store.name);
  const brandDisplay = hasCanTho ? store.name : `${store.name} Cần Thơ`;
  const title = `${brandDisplay} (laplapcantho) — Mua Bán Laptop Cũ & Mới Uy Tín`;
  const description = `${brandDisplay} (laplapcantho) chuyên laptop cũ Like New 99%, laptop Gaming RTX, MacBook, laptop văn phòng & sinh viên tại Cần Thơ. Bao test 7 ngày, trả góp 0%, bảo hành uy tín.`;

  return {
    title: { absolute: title },
    description,
    keywords: [
      "laplapcantho",
      "LapLap Cần Thơ",
      "LapLap Laptop",
      "LapLap",
      "laptop cũ Cần Thơ",
      "mua laptop Cần Thơ",
      "laptop gaming Cần Thơ",
      "laptop sinh viên Cần Thơ",
      "MacBook cũ Cần Thơ",
      "laptop trả góp 0% Cần Thơ",
      "sửa chữa laptop Cần Thơ",
      store.name,
    ],
    alternates: { canonical: `${baseUrl}/` },
    openGraph: {
      type: "website",
      locale: "vi_VN",
      url: `${baseUrl}/`,
      siteName: store.name,
      title,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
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
  };
}

export default async function ClientHomePage() {
  const [initialLaptops, store] = await Promise.all([
    getHomeInitialLaptops(15),
    getStoreInfoForRequest(),
  ]);

  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const phone = store.hotline || store.phone;

  const secondRowLaptops =
    initialLaptops.length > 5 ? initialLaptops.slice(5, 10) : initialLaptops.slice(0, 5);

  const sameAs = [
    store.social_links?.facebook,
    store.social_links?.tiktok,
    store.social_links?.youtube,
    store.social_links?.instagram,
    store.social_links?.zalo,
  ].filter((u): u is string => Boolean(u && /^https?:\/\//i.test(u)));

  let hostName = "";
  try {
    const parsed = new URL(baseUrl);
    if (parsed.hostname && !/localhost|127\.0\.0\.1/.test(parsed.hostname)) {
      hostName = parsed.hostname.replace(/^www\./, "");
    }
  } catch {
    /* ignore */
  }

  const alternateNames = Array.from(
    new Set([
      "LapLap Cần Thơ",
      "laplapcantho",
      "LapLap Laptop",
      "LapLap",
      ...(hostName ? [hostName] : []),
    ]),
  );

  // Structured Data: LocalBusiness (ComputerStore) + WebSite SearchAction + Featured ItemList
  const storeJsonLd = {
    "@context": "https://schema.org",
    "@type": "ComputerStore",
    "@id": `${baseUrl}/#store`,
    name: store.name,
    alternateName: alternateNames,
    url: baseUrl,
    telephone: phone,
    email: store.email,
    description: store.description,
    ...(sameAs.length > 0 ? { sameAs } : {}),
    priceRange: "5.000.000₫ - 50.000.000₫",
    address: {
      "@type": "PostalAddress",
      streetAddress: store.address,
      addressLocality: "Ninh Kiều",
      addressRegion: "Cần Thơ",
      addressCountry: "VN",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: 10.01755,
      longitude: 105.75632,
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
        opens: "09:00",
        closes: "19:30",
      },
    ],
  };

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${baseUrl}/#website`,
    name: store.name,
    alternateName: alternateNames,
    url: baseUrl,
    publisher: { "@id": `${baseUrl}/#store` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${baseUrl}/products?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  const itemListJsonLd =
    initialLaptops.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: `Laptop mới về tại ${store.name}`,
          numberOfItems: initialLaptops.slice(0, 10).length,
          itemListElement: initialLaptops.slice(0, 10).map((p, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            url: `${baseUrl}/products/${p.slug}`,
            name: p.name,
          })),
        }
      : null;

  return (
    <div className="relative bg-[#f6f7fa] dark:bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(storeJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />
      {itemListJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
        />
      )}

      <HeroSection initialProducts={initialLaptops} />
      <FeaturedProducts initialProducts={initialLaptops.slice(0, 5)} />
      <FlashSale initialProducts={initialLaptops} />
      <ProductSection
        title="Hiệu năng cao · Gaming & Đồ họa"
        description="Cấu hình mạnh mẽ cho thiết kế 3D, lập trình, dựng phim và chiến game."
        kind="laptop"
        sort="price_desc"
        limit={5}
        moreHref="/products?kind=laptop&sort=price_desc"
        initialProducts={secondRowLaptops}
      />
      <BestSellers />
      <PriceRangeSection />
      <ServiceCards />
      <Testimonials />
      <StoreMapSection
        title="Ghé cửa hàng xem & test máy trực tiếp"
        subtitle="Xem đường đi trên Google Maps để đến cửa hàng kiểm tra máy, nâng cấp linh kiện hoặc bảo hành nhanh."
      />
      <ContactCta />
    </div>
  );
}
