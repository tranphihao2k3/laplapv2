import type { Metadata } from "next";
import { Suspense } from "react";
import { getStoreInfoForRequest } from "@/lib/request-shop";
import { getInitialProductListingPage } from "@/lib/home/get-home-initial-data";
import { env } from "@/lib/env";
import { ProductListing } from "./_components/product-listing";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const store = await getStoreInfoForRequest();
  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const title = "Tất cả Laptop Cũ & Mới Giá Tốt Cần Thơ";
  const description = `Danh sách laptop Gaming RTX, MacBook, laptop văn phòng & sinh viên đang sẵn hàng tại ${store.name} Cần Thơ. Lọc nhanh theo CPU, RAM, card đồ họa, tầm giá — trả góp 0%, bao test 7 ngày.`;

  return {
    title,
    description,
    keywords: [
      "danh sách laptop Cần Thơ",
      "laptop cũ giá rẻ Cần Thơ",
      "laptop gaming RTX",
      "laptop văn phòng 16GB RAM",
      "MacBook cũ Cần Thơ",
      "linh kiện PC Cần Thơ",
      store.name,
    ],
    alternates: { canonical: `${baseUrl}/products` },
    openGraph: {
      type: "website",
      locale: "vi_VN",
      url: `${baseUrl}/products`,
      siteName: store.name,
      title: `${title} | ${store.name}`,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${store.name}`,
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

export default async function ProductListingPage() {
  const [initialData, store] = await Promise.all([
    getInitialProductListingPage(24),
    getStoreInfoForRequest(),
  ]);

  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `Tất cả sản phẩm laptop tại ${store.name}`,
    url: `${baseUrl}/products`,
    description: `Danh sách laptop đang sẵn hàng tại ${store.name} Cần Thơ.`,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: initialData.items.length,
      itemListElement: initialData.items.slice(0, 20).map((p, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: `${baseUrl}/products/${p.slug}`,
        name: p.name,
      })),
    },
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Trang chủ", item: `${baseUrl}/` },
      { "@type": "ListItem", position: 2, name: "Sản phẩm", item: `${baseUrl}/products` },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <Suspense fallback={<div className="container py-10 text-sm text-muted-foreground">Đang tải...</div>}>
        <ProductListing initialData={initialData} />
      </Suspense>
    </>
  );
}
