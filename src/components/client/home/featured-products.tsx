"use client";

import { ProductSection } from "./product-section";
import type { PublicProduct } from "./use-home-data";

export function FeaturedProducts({ initialProducts }: { initialProducts?: PublicProduct[] }) {
  return (
    <ProductSection
      title="Máy mới về"
      description="Chọn máy, xem ảnh thật và cấu hình chi tiết."
      kind="laptop"
      sort="newest"
      limit={5}
      moreHref="/products?kind=laptop&sort=newest"
      initialProducts={initialProducts}
    />
  );
}
