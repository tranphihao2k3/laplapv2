"use client";

import { useState } from "react";
import Link from "next/link";
import { PackageX, Laptop, Cpu, ArrowRight, Sparkles } from "lucide-react";
import { HomeProductCard } from "@/components/client/home/home-product-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  useProductFilters,
  useProductQueryState,
  useProducts,
} from "../_lib/use-product-query";
import type { ProductListResponse, ProductQuery } from "../_lib/types";
import { FilterPanel } from "./filter-panel";
import { ProductToolbar } from "./product-toolbar";
import { Pagination } from "./pagination";
import { useAddToCart } from "@/components/client/cart/add-to-cart";
import { KIND_DESCRIPTION, KIND_LABEL, type ProductKind } from "@/lib/product-kind";

function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-3">
          <Skeleton className="aspect-[4/3] w-full rounded-xl" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-8 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}

function KindSwitcher({ value, onChange }: { value: ProductKind; onChange: (k: ProductKind) => void }) {
  return (
    <div className="inline-flex items-center rounded-xl border border-white/25 bg-white/15 p-1 text-sm backdrop-blur-md">
      <button
        type="button"
        onClick={() => onChange("laptop")}
        aria-pressed={value === "laptop"}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all sm:text-[13px]",
          value === "laptop"
            ? "bg-white text-sky-800 shadow-sm"
            : "text-white/90 hover:bg-white/10 hover:text-white",
        )}
      >
        <Laptop className="h-4 w-4" /> Laptop
      </button>
      <button
        type="button"
        onClick={() => onChange("pc_component")}
        aria-pressed={value === "pc_component"}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all sm:text-[13px]",
          value === "pc_component"
            ? "bg-white text-sky-800 shadow-sm"
            : "text-white/90 hover:bg-white/10 hover:text-white",
        )}
      >
        <Cpu className="h-4 w-4" /> Linh kiện PC
      </button>
    </div>
  );
}

const LAPTOP_QUICK_CHIPS: Array<{
  label: string;
  isActive: (q: ProductQuery) => boolean;
  patch: Partial<ProductQuery>;
}> = [
  {
    label: "Tất cả",
    isActive: (q) => !q.minPrice && !q.maxPrice && !q.ram && !q.q,
    patch: { minPrice: 0, maxPrice: 0, ram: "", q: "" },
  },
  {
    label: "Dưới 15 triệu",
    isActive: (q) => q.minPrice === 0 && q.maxPrice === 15_000_000,
    patch: { minPrice: 0, maxPrice: 15_000_000 },
  },
  {
    label: "15 – 25 triệu",
    isActive: (q) => q.minPrice === 15_000_000 && q.maxPrice === 25_000_000,
    patch: { minPrice: 15_000_000, maxPrice: 25_000_000 },
  },
  {
    label: "Trên 25 triệu",
    isActive: (q) => q.minPrice === 25_000_000 && q.maxPrice === 0,
    patch: { minPrice: 25_000_000, maxPrice: 0 },
  },
  {
    label: "RAM 16GB",
    isActive: (q) => q.ram.toLowerCase() === "16gb",
    patch: { ram: "16GB" },
  },
  {
    label: "Gaming · RTX",
    isActive: (q) => q.q.toLowerCase() === "rtx",
    patch: { q: "rtx" },
  },
];

export function ProductListing({ initialData }: { initialData?: ProductListResponse }) {
  const { query, setQuery, setKind, reset, activeCount } = useProductQueryState();
  const { data: filters } = useProductFilters(query.kind);
  const { data, isLoading, isError, isFetching } = useProducts(query, initialData);
  const [sheetOpen, setSheetOpen] = useState(false);
  const addToCart = useAddToCart();

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 0;
  const kind = query.kind;
  const isPc = kind === "pc_component";

  const handleSetQueryMobile = (patch: Parameters<typeof setQuery>[0]) => {
    setQuery(patch);
  };

  return (
    <div className="min-h-screen bg-[#f6f9fd] pb-12 dark:bg-background">
      {/* Compact Sapphire Header Banner */}
      <div className="border-b border-slate-200/70 bg-gradient-to-r from-[#0b4f8a] via-[#1565c0] to-[#0284c7] py-6 text-white">
        <div className="container">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white/95 backdrop-blur-sm">
                <Sparkles className="h-3 w-3 text-amber-200" />
                <span>{total > 0 ? `${total} ${KIND_LABEL[kind].toLowerCase()} đang sẵn hàng` : KIND_LABEL[kind]}</span>
              </div>
              <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                {isPc ? "Linh kiện PC chính hãng" : "Tất cả Laptop tuyển chọn"}
              </h1>
              <p className="mt-1 text-xs text-white/85 sm:text-[13.5px]">
                {KIND_DESCRIPTION[kind]}
              </p>
            </div>
            <KindSwitcher value={kind} onChange={setKind} />
          </div>
        </div>
      </div>

      <div className="container pt-5">
        {/* Quick Filter Chips (Laptop) */}
        {!isPc && (
          <div className="mb-4 flex items-center gap-2 overflow-x-auto pb-1">
            <span className="shrink-0 text-xs font-semibold text-slate-500">Chọn nhanh:</span>
            {LAPTOP_QUICK_CHIPS.map((chip) => {
              const active = chip.isActive(query);
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => setQuery(chip.patch)}
                  className={cn(
                    "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all",
                    active
                      ? "border-sky-600 bg-sky-600 text-white shadow-xs"
                      : "border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 dark:border-border dark:bg-card dark:text-foreground",
                  )}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Banner nhỏ cho nhóm Linh kiện PC — gợi ý PC Builder. */}
        {isPc && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200/80 bg-gradient-to-r from-sky-50 via-blue-50/80 to-white p-4 shadow-2xs dark:border-sky-900/40 dark:from-sky-950/30 dark:to-card">
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-sky-100">
                Tự chọn linh kiện để xây dựng cấu hình PC của bạn
              </p>
              <p className="text-xs text-slate-600 dark:text-sky-300/80">
                Hệ thống tự động kiểm tra tương thích mainboard, CPU, RAM, VGA và nguồn...
              </p>
            </div>
            <Button asChild size="sm" className="rounded-xl bg-sky-600 hover:bg-sky-700">
              <Link href="/pc-builder">
                Mở PC Builder <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        )}

        <div className="lg:grid lg:grid-cols-[260px_1fr] lg:gap-5">
          {/* Sidebar lọc — desktop */}
          <aside className="hidden lg:block">
            <div className="sticky top-20 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] dark:border-border dark:bg-card">
              <FilterPanel
                filters={filters}
                query={query}
                setQuery={setQuery}
                reset={reset}
                activeCount={activeCount}
              />
            </div>
          </aside>

          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-[0_2px_8px_rgba(15,23,42,0.03)] dark:border-border dark:bg-card">
              <ProductToolbar
                query={query}
                setQuery={setQuery}
                total={total}
                activeCount={activeCount}
                kindLabel={KIND_LABEL[kind]}
                onOpenFilters={() => setSheetOpen(true)}
              />
            </div>

            {/* Drawer lọc — mobile */}
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>
                <span className="hidden" />
              </SheetTrigger>
              <SheetContent side="left" className="w-[300px] overflow-y-auto sm:w-[340px]">
                <SheetHeader>
                  <SheetTitle>Bộ lọc sản phẩm</SheetTitle>
                </SheetHeader>
                <div className="mt-4">
                  <FilterPanel
                    filters={filters}
                    query={query}
                    setQuery={handleSetQueryMobile}
                    reset={reset}
                    activeCount={activeCount}
                  />
                </div>
              </SheetContent>
            </Sheet>

            {isError ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200/80 bg-white py-16 text-center shadow-2xs">
                <PackageX className="h-10 w-10 text-slate-400" />
                <p className="text-sm text-slate-500">Đã xảy ra lỗi khi tải sản phẩm.</p>
                <Button variant="outline" className="rounded-xl" onClick={() => window.location.reload()}>
                  Thử lại
                </Button>
              </div>
            ) : isLoading ? (
              <GridSkeleton />
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200/80 bg-white py-16 text-center shadow-2xs">
                <PackageX className="h-10 w-10 text-slate-400" />
                <p className="font-semibold text-slate-800">
                  Không tìm thấy {KIND_LABEL[kind].toLowerCase()} phù hợp
                </p>
                <p className="text-sm text-slate-500">
                  {isPc
                    ? "Thử chọn loại linh kiện khác hoặc bỏ bộ lọc."
                    : "Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm."}
                </p>
                {(activeCount > 0 || query.q) && (
                  <Button variant="outline" className="rounded-xl" onClick={reset}>
                    Xóa bộ lọc
                  </Button>
                )}
              </div>
            ) : (
              <div
                className={isFetching ? "opacity-60 transition-opacity" : "transition-opacity"}
                aria-busy={isFetching}
              >
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
                  {items.map((p) => (
                    <HomeProductCard key={p.id} product={p} onAddToCart={addToCart} />
                  ))}
                </div>
              </div>
            )}

            {totalPages > 1 && (
              <div className="pt-4">
                <Pagination
                  page={query.page}
                  totalPages={totalPages}
                  onChange={(page) => setQuery({ page }, { resetPage: false })}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
