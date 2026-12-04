"use client";

import { ProductSection } from "./product-section";
import { useHomeFilters } from "./use-home-data";

export function BestSellers() {
  const { data } = useHomeFilters();
  const topBrand = data?.brands?.[0];
  if (!topBrand) return null;

  return (
    <ProductSection
      title={`Laptop ${topBrand.label} nổi bật`}
      description={`Tuyển chọn các mẫu ${topBrand.label} bán chạy và bền bỉ nhất.`}
      sort="newest"
      brand={topBrand.value}
      limit={5}
      moreHref={`/products?kind=laptop&brand=${topBrand.value}`}
    />
  );
}
