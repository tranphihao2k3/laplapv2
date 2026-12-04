import type { MetadataRoute } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";

// Sitemap sinh động: toàn bộ trang công khai, công cụ test laptop và sản phẩm active.
// Next.js phục vụ tự động tại /sitemap.xml.
export const revalidate = 3600; // làm mới mỗi giờ

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const now = new Date();

  const toAbsolute = (url: string) =>
    /^https?:\/\//i.test(url) ? url : `${baseUrl}${url.startsWith("/") ? "" : "/"}${url}`;

  // Trang tĩnh & công cụ công khai.
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/products`, lastModified: now, changeFrequency: "daily", priority: 0.95 },
    { url: `${baseUrl}/test-laptop`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/test-laptop/keyboard`, lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    { url: `${baseUrl}/test-laptop/display`, lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    { url: `${baseUrl}/test-laptop/speakers`, lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    { url: `${baseUrl}/test-laptop/camera-mic`, lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    { url: `${baseUrl}/dich-vu-sua-chua`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/so-sanh`, lastModified: now, changeFrequency: "weekly", priority: 0.75 },
    { url: `${baseUrl}/tra-gop`, lastModified: now, changeFrequency: "monthly", priority: 0.75 },
    { url: `${baseUrl}/pc-builder`, lastModified: now, changeFrequency: "weekly", priority: 0.75 },
    { url: `${baseUrl}/tra-cuu-bao-hanh`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/cau-hoi-thuong-gap`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    // Chính sách pháp lý — Nghị định 52/2013 + 85/2021.
    { url: `${baseUrl}/chinh-sach-bao-hanh`, changeFrequency: "yearly", priority: 0.35 },
    { url: `${baseUrl}/chinh-sach-doi-tra`, changeFrequency: "yearly", priority: 0.35 },
    { url: `${baseUrl}/chinh-sach-giao-hang`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${baseUrl}/chinh-sach-thanh-toan`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${baseUrl}/chinh-sach-bao-mat`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${baseUrl}/dieu-khoan-su-dung`, changeFrequency: "yearly", priority: 0.25 },
    { url: `${baseUrl}/chinh-sach-giai-quyet-khieu-nai`, changeFrequency: "yearly", priority: 0.25 },
  ];

  // Sản phẩm active — dùng Admin client để không phụ thuộc cookie khi bot crawl /sitemap.xml.
  let productRoutes: MetadataRoute.Sitemap = [];
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const supabase = createAdminClient() as any;
    const { data } = await supabase
      .from("products")
      .select("slug, updated_at, thumbnail_url")
      .eq("status", "active")
      .not("slug", "is", null)
      .order("updated_at", { ascending: false })
      .limit(1000);

    if (Array.isArray(data)) {
      productRoutes = data
        .filter((p: { slug: string | null }) => Boolean(p.slug))
        .map((p: { slug: string; updated_at: string | null; thumbnail_url: string | null }) => ({
          url: `${baseUrl}/products/${p.slug}`,
          lastModified: p.updated_at ? new Date(p.updated_at) : now,
          changeFrequency: "weekly" as const,
          priority: 0.85,
          ...(p.thumbnail_url ? { images: [toAbsolute(p.thumbnail_url)] } : {}),
        }));
    }
  } catch {
    // Bỏ qua nếu DB tạm không sẵn sàng lúc build — vẫn trả staticRoutes đầy đủ.
  }

  return [...staticRoutes, ...productRoutes];
}
