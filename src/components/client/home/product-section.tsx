"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HomeProductCard } from "./home-product-card";
import { useHomeProducts, type PublicProduct } from "./use-home-data";
import { useAddToCart } from "@/components/client/cart/add-to-cart";
import { cn } from "@/lib/utils";
import type { ProductKind } from "@/lib/product-kind";

export function ProductSection({
  title,
  description,
  sort = "newest",
  brand,
  category,
  kind,
  limit = 5,
  moreHref = "/products",
  className,
  initialProducts,
}: {
  title: string;
  eyebrow?: string;
  description?: string;
  sort?: "newest" | "price_asc" | "price_desc" | "name_asc";
  brand?: string;
  category?: string;
  /** Lọc theo phân loại sản phẩm — "laptop" hoặc "pc_component". */
  kind?: ProductKind;
  limit?: number;
  moreHref?: string;
  className?: string;
  initialProducts?: PublicProduct[];
}) {
  const hasInitial = Boolean(initialProducts && initialProducts.length > 0);
  const { data, isLoading: queryLoading } = useHomeProducts(
    { sort, brand, category, kind, limit },
    !hasInitial,
  );
  const isLoading = !hasInitial && queryLoading;
  const products = hasInitial ? initialProducts! : (data?.items ?? []);
  const addToCart = useAddToCart();

  if (!isLoading && products.length === 0) return null;

  return (
    <section className={cn("container py-5 sm:py-7", className)}>
      <div className="mb-3.5 flex items-end justify-between gap-4">
        <div className="flex items-start gap-2.5">
          <span className="mt-1 h-5 w-1 shrink-0 rounded-full bg-gradient-to-b from-sky-500 to-blue-600" />
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl dark:text-foreground">
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px] dark:text-muted-foreground">
                {description}
              </p>
            )}
          </div>
        </div>
        <Link
          href={moreHref}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-sky-700 shadow-2xs transition-colors hover:border-sky-300 hover:bg-sky-50"
        >
          <span>Xem tất cả</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
        {isLoading
          ? Array.from({ length: Math.min(limit, 5) }).map((_, i) => (
              <div key={i} className="h-[340px] animate-pulse rounded-2xl bg-slate-200/70 dark:bg-muted" />
            ))
          : products.slice(0, limit).map((p) => (
              <HomeProductCard key={p.id} product={p} className="h-full" onAddToCart={addToCart} />
            ))}
      </div>
    </section>
  );
}
