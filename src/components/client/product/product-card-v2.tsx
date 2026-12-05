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
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/85 bg-white text-slate-900 shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition-all duration-300 hover:-translate-y-1 hover:border-sky-300 hover:shadow-[0_18px_36px_-14px_rgba(2,132,199,0.22)] dark:border-slate-800 dark:bg-card dark:text-card-foreground",
        className,
      )}
    >
      {/* Stretched link */}
      <Link
        href={`/products/${product.slug}`}
        aria-label={product.name}
        className="absolute inset-0 z-[1] rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
      />

      {/* Framed Product Image Area */}
      <div className="relative aspect-[4/3] overflow-hidden bg-slate-50 dark:bg-muted/40">
        {product.image ? (
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className="object-contain p-2.5 transition-transform duration-300 group-hover:scale-105"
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
        <div className="pointer-events-none absolute left-2.5 top-2.5 z-20 flex flex-col gap-1">
          {discount > 0 ? (
            <span className="inline-flex items-center rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
              -{discount}%
            </span>
          ) : product.badge ? (
            <span className="inline-flex items-center rounded-md bg-sky-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
              {product.badge}
            </span>
          ) : product.isHot ? (
            <span className="inline-flex items-center rounded-md bg-orange-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
              Bán chạy
            </span>
          ) : product.isNew ? (
            <span className="inline-flex items-center rounded-md bg-sky-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
              Mới về
            </span>
          ) : null}
        </div>

        {/* Top-right Trả góp 0% Pill */}
        {hasPrice && !isOutOfStock && (
          <span className="pointer-events-none absolute right-2.5 top-2.5 z-20 inline-flex items-center rounded-md bg-emerald-600/95 px-2 py-0.5 text-[10px] font-semibold text-white shadow-xs">
            Trả góp 0%
          </span>
        )}

        {/* Quick View subtle eye icon */}
        {onQuickView && (
          <button
            type="button"
            onClick={handleQuickView}
            aria-label="Xem nhanh"
            className="absolute bottom-2.5 right-2.5 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-slate-700 opacity-0 shadow-sm ring-1 ring-slate-200/80 transition-all hover:bg-sky-600 hover:text-white group-hover:opacity-100"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col gap-2.5 border-t border-slate-100 p-3.5 dark:border-border">
        {/* Title */}
        <h3 className="line-clamp-2 min-h-[38px] text-[13.5px] font-semibold leading-[1.4] text-slate-800 transition-colors group-hover:text-sky-700 dark:text-foreground">
          {product.name}
        </h3>

        {/* Price Row — clean, single focus */}
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-[16px] font-extrabold tracking-tight text-rose-600">
            {hasPrice ? formatCurrency(product.price) : "Liên hệ giá"}
          </span>
          {product.originalPrice != null &&
            product.originalPrice > 0 &&
            product.originalPrice > product.price && (
              <span className="text-[11.5px] text-slate-400 line-through">
                {formatCurrency(product.originalPrice)}
              </span>
            )}
          {!isOutOfStock && !hasPrice && (
            <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
              Còn hàng
            </span>
          )}
        </div>

        {/* Clean 2-Column Aligned Spec Grid */}
        {hasSpecs && (
          <div className="mt-auto grid grid-cols-2 gap-x-2.5 gap-y-1.5 rounded-xl bg-slate-50/90 px-2.5 py-2 text-[11px] text-slate-600 dark:bg-muted/50 dark:text-muted-foreground">
            {extracted.cpu && (
              <div className="flex min-w-0 items-center gap-1.5" title={extracted.cpu}>
                <Cpu className="h-3.5 w-3.5 shrink-0 text-sky-600/85" />
                <span className="truncate font-medium text-slate-700 dark:text-foreground">
                  {cleanSpecValue(extracted.cpu, 14)}
                </span>
              </div>
            )}
            {extracted.ram && (
              <div className="flex min-w-0 items-center gap-1.5" title={extracted.ram}>
                <MemoryStick className="h-3.5 w-3.5 shrink-0 text-sky-600/85" />
                <span className="truncate font-medium text-slate-700 dark:text-foreground">
                  {cleanSpecValue(extracted.ram, 12)}
                </span>
              </div>
            )}
            {extracted.ssd && (
              <div className="flex min-w-0 items-center gap-1.5" title={extracted.ssd}>
                <HardDrive className="h-3.5 w-3.5 shrink-0 text-sky-600/85" />
                <span className="truncate font-medium text-slate-700 dark:text-foreground">
                  {cleanSpecValue(extracted.ssd, 12)}
                </span>
              </div>
            )}
            {(extracted.gpu || extracted.screen) && (
              <div
                className="flex min-w-0 items-center gap-1.5"
                title={extracted.gpu || extracted.screen}
              >
                {extracted.gpu ? (
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-sky-600/85" />
                ) : (
                  <Monitor className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                )}
                <span className="truncate font-medium text-slate-700 dark:text-foreground">
                  {cleanSpecValue((extracted.gpu || extracted.screen)!, 14)}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Bottom 2-Button Equal Action Row */}
        {!hideAddToCart && (
          <div className={cn("relative z-20 grid gap-2 pt-0.5", showCompare ? "grid-cols-2" : "grid-cols-1", !hasSpecs && "mt-auto")}>
            {showCompare && (
              <button
                type="button"
                onClick={handleCompare}
                title={inCompare ? "Bỏ so sánh" : "Thêm vào so sánh"}
                className={cn(
                  "inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition-colors",
                  inCompare
                    ? "border-sky-600 bg-sky-600 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-sky-300 hover:bg-sky-50/70 hover:text-sky-700 dark:border-border dark:bg-background dark:text-muted-foreground",
                )}
              >
                {inCompare ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Scale className="h-3.5 w-3.5 shrink-0" />}
                <span>{inCompare ? "Đã chọn" : "So sánh"}</span>
              </button>
            )}

            {product.variantId && onAddToCart ? (
              <button
                type="button"
                disabled={isOutOfStock || busy}
                onClick={handleAddToCart}
                className={cn(
                  "inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors",
                  isOutOfStock
                    ? "cursor-not-allowed bg-slate-100 text-slate-400"
                    : busy
                      ? "bg-emerald-600 text-white"
                      : "bg-sky-600 text-white hover:bg-sky-700",
                )}
              >
                {busy ? (
                  <>
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    <span>Đã thêm</span>
                  </>
                ) : (
                  <>
                    <ShoppingCart className="h-3.5 w-3.5 shrink-0" />
                    <span>{isOutOfStock ? "Hết hàng" : "Thêm giỏ"}</span>
                  </>
                )}
              </button>
            ) : (
              <Link
                href={`/products/${product.slug}`}
                className="inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-sky-600 text-xs font-semibold text-white transition-colors hover:bg-sky-700"
              >
                <span>Chi tiết</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
              </Link>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
