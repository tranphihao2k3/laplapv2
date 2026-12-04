"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import {
  Eye,
  ShoppingCart,
  PackageX,
  ArrowUpRight,
  Cpu,
  Monitor,
  HardDrive,
  MemoryStick,
  Scale,
  Check,
  Sparkles,
} from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import { useCompareStore, type CompareItem } from "@/stores/compare-store";
import { toast } from "sonner";

export type ProductCardV2Product = {
  id: string;
  name: string;
  slug: string;
  price: number;
  image?: string | null;
  originalPrice?: number;
  inStock?: boolean;
  stockQty?: number;
  badge?: string;
  isNew?: boolean;
  isHot?: boolean;
  discountPercent?: number;
  variantId?: string;
  attributes?: string;
  specs?: Record<string, string>;
};

type ProductCardV2Props = {
  product: ProductCardV2Product;
  className?: string;
  hideAddToCart?: boolean;
  showWishlist?: boolean;
  showQuickView?: boolean;
  showCompare?: boolean;
  onAddToCart?: (product: ProductCardV2Product & {
    productId: string;
    variantId: string;
    image: string | null;
    attributes: string;
    stockQty?: number;
  }) => void;
  onWishlistToggle?: (productId: string, next: boolean) => void;
  onQuickView?: (product: ProductCardV2Product) => void;
};

type ExtractedSpecs = {
  cpu?: string;
  ram?: string;
  ssd?: string;
  gpu?: string;
  screen?: string;
};

function findSpec(specs: Record<string, string> | undefined, patterns: string[]): string | undefined {
  if (!specs) return undefined;
  const entries = Object.entries(specs);
  for (const pat of patterns) {
    const found = entries.find(([k, v]) => {
      if (!v || !String(v).trim()) return false;
      const lk = k.toLowerCase().trim();
      return lk === pat || lk.includes(pat);
    });
    if (found) return String(found[1]).trim();
  }
  return undefined;
}

function cleanSpecValue(value: string, maxLen = 16): string {
  const compact = value
    .replace(/intel\s+core\s+/i, "")
    .replace(/amd\s+ryzen\s+/i, "R")
    .replace(/nvidia\s+geforce\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (compact.length <= maxLen) return compact;
  return compact.slice(0, maxLen - 1).trimEnd() + "…";
}

function extractCardSpecs(specs?: Record<string, string>): ExtractedSpecs {
  if (!specs) return {};
  return {
    cpu: findSpec(specs, ["cpu", "vi xử lý", "bộ xử lý", "chip"]),
    ram: findSpec(specs, ["ram", "bộ nhớ"]),
    ssd: findSpec(specs, ["ssd", "storage", "ổ cứng", "dung lượng"]),
    gpu: findSpec(specs, ["vga", "gpu", "card đồ họa", "card màn hình", "đồ họa"]),
    screen: findSpec(specs, ["screen", "display", "màn hình"]),
  };
}

export function ProductCardV2({
  product,
  className,
  hideAddToCart = false,
  showCompare = true,
  onAddToCart,
  onQuickView,
}: ProductCardV2Props) {
  const [busy, setBusy] = useState(false);
  const compareHydrated = useCompareStore((s) => s.hydrated);
  const compareItems = useCompareStore((s) => s.items);
  const toggleCompare = useCompareStore((s) => s.toggle);
  const inCompare = compareHydrated && compareItems.some((i) => i.id === product.id);

  const computedDiscount =
    product.originalPrice != null && product.originalPrice > 0 && product.originalPrice > product.price
      ? Math.round((1 - product.price / product.originalPrice) * 100)
      : 0;
  const discount =
    typeof product.discountPercent === "number" && product.discountPercent > 0
      ? Math.round(product.discountPercent)
      : computedDiscount;

  const extracted = extractCardSpecs(product.specs);
  const hasSpecs = Boolean(
    extracted.cpu || extracted.ram || extracted.ssd || extracted.gpu || extracted.screen,
  );
  const isOutOfStock = product.inStock === false || product.stockQty === 0;
  const hasPrice = product.price > 0;

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;
    setBusy(true);
    try {
      onAddToCart?.({
        ...product,
        productId: product.id,
        variantId: product.variantId ?? product.id,
        image: product.image ?? null,
        attributes: product.attributes ?? "",
        stockQty: product.stockQty,
      });
    } finally {
      window.setTimeout(() => setBusy(false), 400);
    }
  };

  const handleCompare = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const item: CompareItem = {
      id: product.id,
      name: product.name,
      slug: product.slug,
      image: product.image ?? null,
      price: product.price,
    };
    const ok = toggleCompare(item);
    if (!ok) {
      toast.info("Danh sách so sánh đã đầy (tối đa 3 máy). Hãy bỏ bớt 1 máy trước.");
    } else if (inCompare) {
      toast.info(`Đã bỏ "${product.name}" khỏi danh sách so sánh`);
    } else {
      toast.success(`Đã thêm "${product.name}" vào so sánh`);
    }
  };

  const handleQuickView = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onQuickView?.(product);
  };

  return (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white text-slate-900 shadow-[0_2px_8px_rgba(15,23,42,0.03)] transition-all duration-250 hover:-translate-y-1 hover:border-sky-300 hover:shadow-[0_16px_32px_-12px_rgba(2,132,199,0.2)] dark:border-slate-800 dark:bg-card dark:text-card-foreground",
        className,
      )}
    >
      {/* Stretched link */}
      <Link
        href={`/products/${product.slug}`}
        aria-label={product.name}
        className="absolute inset-0 z-[1] rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
      />

      {/* Clean Studio Image Area */}
      <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-b from-slate-50/90 to-slate-100/60 dark:from-muted/40 dark:to-muted/20">
        {product.image ? (
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className="object-contain p-3 transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-slate-400">
            Chưa có ảnh
          </div>
        )}

        {/* Out of stock overlay */}
        {isOutOfStock && (
          <div className="absolute inset-0 z-[5] flex items-center justify-center bg-white/75 backdrop-blur-[1px] dark:bg-background/80">
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 shadow-sm">
              <PackageX className="h-3.5 w-3.5" />
              Tạm hết hàng
            </span>
          </div>
        )}

        {/* Top-left Status Badge */}
        <div className="pointer-events-none absolute left-2 top-2 z-20 flex flex-col gap-1">
          {discount > 0 ? (
            <span className="inline-flex items-center rounded-lg bg-gradient-to-r from-rose-600 to-red-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
              -{discount}%
            </span>
          ) : product.badge ? (
            <span className="inline-flex items-center rounded-lg bg-gradient-to-r from-sky-600 to-blue-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
              {product.badge}
            </span>
          ) : product.isHot ? (
            <span className="inline-flex items-center rounded-lg bg-gradient-to-r from-orange-500 to-rose-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
              Bán chạy
            </span>
          ) : product.isNew ? (
            <span className="inline-flex items-center rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
              Mới về
            </span>
          ) : null}
        </div>

        {/* Top-right Trả góp 0% Pill */}
        {hasPrice && !isOutOfStock && (
          <span className="pointer-events-none absolute right-2 top-2 z-20 inline-flex items-center rounded-lg bg-emerald-600/95 px-2 py-0.5 text-[10px] font-semibold text-white shadow-xs">
            Trả góp 0%
          </span>
        )}

        {/* Quick View subtle eye icon */}
        {onQuickView && (
          <button
            type="button"
            onClick={handleQuickView}
            aria-label="Xem nhanh"
            className="absolute bottom-2 right-2 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-slate-600 opacity-0 shadow-sm ring-1 ring-slate-200 transition-all hover:bg-sky-600 hover:text-white group-hover:opacity-100"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col gap-2 p-3">
        {/* Title */}
        <h3 className="line-clamp-2 min-h-[36px] text-[13px] font-semibold leading-[1.38] text-slate-800 transition-colors group-hover:text-sky-700 dark:text-foreground">
          {product.name}
        </h3>

        {/* Price Row */}
        <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
          <span className="text-[15.5px] font-extrabold tracking-tight text-rose-600">
            {hasPrice ? formatCurrency(product.price) : "Liên hệ giá"}
          </span>
          {product.originalPrice != null &&
            product.originalPrice > 0 &&
            product.originalPrice > product.price && (
              <span className="text-[11px] text-slate-400 line-through">
                {formatCurrency(product.originalPrice)}
              </span>
            )}
          {!isOutOfStock && !hasPrice && (
            <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
              Còn hàng
            </span>
          )}
        </div>

        {/* Structured Spec Mini-Grid */}
        {hasSpecs && (
          <div className="mt-auto rounded-xl border border-slate-100 bg-slate-50/90 p-2 text-[10.5px] text-slate-600 dark:border-border dark:bg-muted/50 dark:text-muted-foreground">
            <div className="grid grid-cols-3 gap-x-1.5 gap-y-1">
              {extracted.cpu && (
                <div className="flex flex-col items-center text-center" title={extracted.cpu}>
                  <Cpu className="mb-0.5 h-3 w-3 text-sky-600/80" />
                  <span className="w-full truncate font-medium text-slate-700 dark:text-foreground">
                    {cleanSpecValue(extracted.cpu, 11)}
                  </span>
                </div>
              )}
              {extracted.ram && (
                <div className="flex flex-col items-center text-center" title={extracted.ram}>
                  <MemoryStick className="mb-0.5 h-3 w-3 text-sky-600/80" />
                  <span className="w-full truncate font-medium text-slate-700 dark:text-foreground">
                    {cleanSpecValue(extracted.ram, 10)}
                  </span>
                </div>
              )}
              {extracted.ssd && (
                <div className="flex flex-col items-center text-center" title={extracted.ssd}>
                  <HardDrive className="mb-0.5 h-3 w-3 text-sky-600/80" />
                  <span className="w-full truncate font-medium text-slate-700 dark:text-foreground">
                    {cleanSpecValue(extracted.ssd, 10)}
                  </span>
                </div>
              )}
            </div>

            {(extracted.gpu || extracted.screen) && (
              <div className="mt-1.5 flex items-center justify-between gap-1.5 border-t border-slate-200/70 pt-1.5 dark:border-border">
                {extracted.gpu && (
                  <div className="flex min-w-0 items-center gap-1" title={extracted.gpu}>
                    <Sparkles className="h-3 w-3 shrink-0 text-sky-600" />
                    <span className="truncate font-medium text-slate-700 dark:text-foreground">
                      {cleanSpecValue(extracted.gpu, 13)}
                    </span>
                  </div>
                )}
                {extracted.screen && (
                  <div className="flex min-w-0 items-center gap-1" title={extracted.screen}>
                    <Monitor className="h-3 w-3 shrink-0 text-slate-400" />
                    <span className="truncate font-medium text-slate-700 dark:text-foreground">
                      {cleanSpecValue(extracted.screen, 12)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Bottom 2-Button Action Row */}
        {!hideAddToCart && (
          <div className={cn("relative z-20 grid gap-1.5 pt-1", showCompare ? "grid-cols-2" : "grid-cols-1", !hasSpecs && "mt-auto")}>
            {showCompare && (
              <button
                type="button"
                onClick={handleCompare}
                className={cn(
                  "inline-flex h-8 items-center justify-center gap-1 rounded-xl border text-[11.5px] font-medium transition-colors",
                  inCompare
                    ? "border-sky-600 bg-sky-600 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-sky-300 hover:bg-sky-50/70 hover:text-sky-700 dark:border-border dark:bg-background dark:text-muted-foreground",
                )}
              >
                {inCompare ? <Check className="h-3.5 w-3.5" /> : <Scale className="h-3.5 w-3.5" />}
                <span>{inCompare ? "Đã chọn" : "So sánh"}</span>
              </button>
            )}

            {product.variantId && onAddToCart ? (
              <button
                type="button"
                disabled={isOutOfStock || busy}
                onClick={handleAddToCart}
                className={cn(
                  "inline-flex h-8 items-center justify-center gap-1 rounded-xl border text-[11.5px] font-semibold transition-colors",
                  isOutOfStock
                    ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                    : busy
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-sky-200/90 bg-sky-50/90 text-sky-700 hover:border-sky-600 hover:bg-sky-600 hover:text-white",
                )}
              >
                {busy ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Đã thêm</span>
                  </>
                ) : (
                  <>
                    <ShoppingCart className="h-3.5 w-3.5" />
                    <span>{isOutOfStock ? "Hết hàng" : "Thêm giỏ"}</span>
                  </>
                )}
              </button>
            ) : (
              <Link
                href={`/products/${product.slug}`}
                className="inline-flex h-8 items-center justify-center gap-1 rounded-xl border border-sky-200/90 bg-sky-50/90 text-[11.5px] font-semibold text-sky-700 transition-colors hover:border-sky-600 hover:bg-sky-600 hover:text-white"
              >
                <span>Chi tiết</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
