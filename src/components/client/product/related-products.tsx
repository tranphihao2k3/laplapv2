"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HomeProductCard } from "@/components/client/home/home-product-card";
import { useAddToCart } from "@/components/client/cart/add-to-cart";

type RelatedProduct = {
  id: string;
  name: string;
  slug: string;
  price: number;
  thumbnail_url: string | null;
};

type Props = {
  products: RelatedProduct[];
};

export function RelatedProducts({ products }: Props) {
  const addToCart = useAddToCart();
  if (!products.length) return null;

  return (
    <section className="relative">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div className="flex items-start gap-2.5">
          <span className="mt-1 h-5 w-1 shrink-0 rounded-full bg-gradient-to-b from-sky-500 to-blue-600" />
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl dark:text-foreground">
              Sản phẩm tương tự
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px] dark:text-muted-foreground">
              Những mẫu máy cùng phân khúc bạn có thể quan tâm
            </p>
          </div>
        </div>
        <Link
          href="/products"
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-sky-700 shadow-2xs transition-colors hover:border-sky-300 hover:bg-sky-50"
        >
          <span>Xem tất cả</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
        {products.slice(0, 5).map((p) => (
          <HomeProductCard
            key={p.id}
            product={{
              id: p.id,
              name: p.name,
              slug: p.slug,
              price: p.price,
              image: p.thumbnail_url ?? undefined,
              inStock: true,
            }}
            onAddToCart={addToCart}
          />
        ))}
      </div>
    </section>
  );
}
