import { ClientHeader } from "@/components/client/layout/client-header";
import { ClientFooter } from "@/components/client/layout/client-footer";
import { CompareBar } from "@/components/client/compare/compare-bar";
import { VoucherFloatingWidget } from "@/components/client/vouchers/voucher-floating-widget";
import { PageViewTracker } from "@/components/client/analytics/page-view-tracker";
import { CookieConsentBanner } from "@/components/client/cookie/cookie-consent-banner";
import { ConsentScripts } from "@/components/client/cookie/consent-scripts";

/**
 * Bật ISR 60 giây cho nhóm route public (client) thay vì `force-dynamic`:
 * - Trang chủ `/`, `/products`, `/products/[slug]` được cache HTML tĩnh trên
 *   CDN/server (TTFB < 50ms trên production).
 * - Khi Admin sửa sản phẩm, checkout bán hàng, hoặc lưu Settings cửa hàng,
 *   `revalidatePath` / `revalidateTag("store-info")` sẽ tự làm mới ngay lập tức.
 */
export const revalidate = 60;

// Metadata (title/description/OG) lấy từ root `src/app/layout.tsx`.
// Không khai báo lại ở đây — nếu set `title.default` thêm lần nữa, template
// `%s | brand` của root sẽ bọc thành "Brand - Laptop Cần Thơ | Brand".

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <ClientHeader />
      <main className="flex-1 animate-fade-in">{children}</main>
      <ClientFooter />
      {/* Thanh so sánh nổi đáy màn hình — tự ẩn khi chưa chọn máy nào. */}
      <CompareBar />
      {/* Banner voucher góc dưới phải — tự ẩn khi không có voucher. */}
      <VoucherFloatingWidget />
      <PageViewTracker />
      <ConsentScripts />
      <CookieConsentBanner />
    </div>
  );
}
