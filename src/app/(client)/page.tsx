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

export const revalidate = 60;

/**
 * Trang chủ LapLap Laptop — bố cục retail hiện đại, tối ưu SSR + ISR (60s):
 *  1. HeroSection       — 3 cột Bento (Danh mục + Slider + 2 thẻ ưu đãi) + Thanh 3 tiện ích nhanh
 *  2. FeaturedProducts  — "Máy mới về" (lưới 5 cột, SSR tức thì)
 *  3. FlashSale         — "SẢN PHẨM NỔI BẬT" (khung xanh dương đậm, carousel 5 máy, SSR tức thì)
 *  4. ProductSection    — "Laptop giá tốt & Hiệu năng cao" (lưới 5 cột)
 *  5. BestSellers       — Thương hiệu nổi bật (lưới 5 cột)
 *  6. PriceRangeSection — Chọn nhanh theo tầm giá
 *  7. ServiceCards      — Hệ sinh thái dịch vụ (sửa chữa, nâng cấp, bảo hành)
 *  8. Testimonials      — Đánh giá & khách hàng thực tế
 *  9. ContactCta        — Kêu gọi tư vấn & liên hệ cửa hàng
 */
export default async function ClientHomePage() {
  const initialLaptops = await getHomeInitialLaptops(15);

  // Tách 5 máy tiếp theo cho mục Laptop hiệu năng cao / giá tốt (fallback nếu ít hơn 10 máy)
  const secondRowLaptops =
    initialLaptops.length > 5 ? initialLaptops.slice(5, 10) : initialLaptops.slice(0, 5);

  return (
    <div className="relative bg-[#f6f7fa] dark:bg-background">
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
