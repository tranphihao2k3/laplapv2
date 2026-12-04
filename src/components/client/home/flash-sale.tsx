"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { useHomeProducts, type PublicProduct } from "./use-home-data";
import { HomeProductCard } from "./home-product-card";
import { useAddToCart } from "@/components/client/cart/add-to-cart";
import { cn } from "@/lib/utils";

const VISIBLE_COUNT = 5;
const ROTATE_INTERVAL_MS = 6000;

export function FlashSale({ initialProducts }: { initialProducts?: PublicProduct[] }) {
  const hasInitial = Boolean(initialProducts && initialProducts.length > 0);
  const { data, isLoading: queryLoading } = useHomeProducts({ sort: "newest", limit: 15 }, !hasInitial);
  const isLoading = !hasInitial && queryLoading;
  const rawItems = useMemo(
    () => (hasInitial ? initialProducts! : (data?.items ?? [])),
    [hasInitial, initialProducts, data?.items],
  );
  const addToCart = useAddToCart();

  const [offset, setOffset] = useState(0);
  const [paused, setPaused] = useState(false);

  const canRotate = rawItems.length > VISIBLE_COUNT;
  const pageCount = Math.max(1, Math.ceil(rawItems.length / VISIBLE_COUNT));

  useEffect(() => {
    if (!canRotate || paused) return;
    const id = window.setInterval(() => {
      setOffset((prev) => (prev + 1) % rawItems.length);
    }, ROTATE_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [canRotate, paused, rawItems.length]);

  const visibleProducts = useMemo(() => {
    if (rawItems.length === 0) return [];
    const count = Math.min(VISIBLE_COUNT, rawItems.length);
    const out: PublicProduct[] = [];
    for (let i = 0; i < count; i++) {
      out.push(rawItems[(offset + i) % rawItems.length]);
    }
    return out;
  }, [rawItems, offset]);

  const handlePrev = () => {
    if (!canRotate) return;
    setOffset((prev) => (prev - 1 + rawItems.length) % rawItems.length);
  };

  const handleNext = () => {
    if (!canRotate) return;
    setOffset((prev) => (prev + 1) % rawItems.length);
  };

  if (!isLoading && rawItems.length === 0) return null;

  const activePage = Math.floor(offset / VISIBLE_COUNT) % pageCount;

  return (
    <section className="container py-5 sm:py-7">
      <div
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0c4a82] via-[#1565c0] to-[#0284c7] p-4 shadow-[0_18px_42px_-20px_rgba(2,132,199,0.6)] sm:p-6"
      >
        {/* Soft luminous ambient glow */}
        <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-sky-300/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-20 h-64 w-64 rounded-full bg-cyan-200/20 blur-3xl" />

        {/* Header Row */}
        <div className="relative z-10 mb-4 flex items-center justify-between gap-3">
          <div className="hidden w-24 sm:block" />

          <div className="flex items-center gap-2 text-center">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-amber-200 ring-1 ring-white/25 backdrop-blur-sm">
              <Sparkles className="h-4 w-4" />
            </span>
            <h2 className="text-lg font-black uppercase tracking-wide text-white sm:text-2xl">
              SẢN PHẨM <span className="text-amber-200">NỔI BẬT</span>
            </h2>
          </div>

          <Link
            href="/products?kind=laptop"
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-sky-800"
          >
            <span>Xem tất cả</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* 5-Column Product Grid + Floating Prev/Next Arrows */}
        <div className="relative z-10">
          {canRotate && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Sản phẩm nổi bật trước"
                className="absolute -left-2.5 top-1/2 z-30 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-lg transition-transform hover:scale-105 hover:text-sky-700 md:flex"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Sản phẩm nổi bật tiếp theo"
                className="absolute -right-2.5 top-1/2 z-30 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-lg transition-transform hover:scale-105 hover:text-sky-700 md:flex"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
            {isLoading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-[340px] animate-pulse rounded-2xl bg-white/20" />
                ))
              : visibleProducts.map((p, idx) => (
                  <HomeProductCard
                    key={`${p.id}-${idx}`}
                    product={{
                      ...p,
                      badge: idx % 2 === 0 ? "Mới về" : "Bán chạy",
                    }}
                    onAddToCart={addToCart}
                  />
                ))}
          </div>
        </div>

        {/* Bottom Indicator Pills */}
        {canRotate && (
          <div className="relative z-10 mt-4 flex items-center justify-center gap-1.5">
            {Array.from({ length: pageCount }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setOffset((idx * VISIBLE_COUNT) % rawItems.length)}
                aria-label={`Trang ${idx + 1}`}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  idx === activePage ? "w-10 bg-white" : "w-3 bg-white/35 hover:bg-white/65",
                )}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
