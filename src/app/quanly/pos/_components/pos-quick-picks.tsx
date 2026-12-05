"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import {
  Check,
  Layers,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { httpGet } from "@/lib/api/http";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatVND } from "./types";
import type { PosSearchGroup, PosSearchHit } from "./product-search";

type Props = {
  shopId: string;
  onPick: (hit: PosSearchHit) => void;
  /** Số lượng mỗi variant đang có trong giỏ hàng (để hiện badge ×N trên card). */
  cartQtyByVariant?: Record<string, number>;
  /** Số SP tối đa hiển thị trên kệ POS (mặc định 40). */
  limit?: number;
};

/**
 * Kệ sản phẩm POS hiện đại — lưới card trực quan:
 *  - Máy mới nhất + còn hàng lên đầu, hết hàng xuống cuối (từ /v1/pos/search).
 *  - Bộ lọc nhanh "Còn hàng" / "Tất cả".
 *  - Bấm 1 chạm thêm vào hoá đơn; nếu máy có nhiều cấu hình còn hàng → hiện hộp chọn nhanh.
 */
export function PosQuickPicks({
  shopId,
  onPick,
  cartQtyByVariant = {},
  limit = 40,
}: Props) {
  const [stockFilter, setStockFilter] = useState<"in_stock" | "all">("in_stock");
  const [pickingGroup, setPickingGroup] = useState<PosSearchGroup | null>(null);

  const q = useQuery({
    queryKey: ["pos-quick-picks", shopId, limit],
    enabled: !!shopId,
    queryFn: () =>
      httpGet<{ groups?: PosSearchGroup[]; items?: PosSearchHit[] }>(
        "/v1/pos/search",
        { shop_id: shopId || undefined, limit },
      ),
    staleTime: 60 * 1000,
  });

  const allGroups = useMemo(() => q.data?.groups ?? [], [q.data]);
  const inStockCount = useMemo(
    () => allGroups.filter((g) => g.total_stock > 0).length,
    [allGroups],
  );
  const visibleGroups = useMemo(
    () =>
      stockFilter === "in_stock"
        ? allGroups.filter((g) => g.total_stock > 0)
        : allGroups,
    [allGroups, stockFilter],
  );

  if (!shopId) return null;

  const handleCardClick = (g: PosSearchGroup) => {
    const inStockVariants = g.variants.filter((v) => v.stock > 0);
    if (inStockVariants.length === 0) return;
    if (inStockVariants.length === 1) {
      onPick(inStockVariants[0]);
      return;
    }
    setPickingGroup(g);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Toolbar lọc nhanh */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/20 px-3 py-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          <span className="text-xs font-semibold text-foreground">
            Kệ sản phẩm
          </span>
          <span className="hidden text-[11px] text-muted-foreground sm:inline">
            · Mới nhất &amp; còn hàng lên đầu
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-lg border bg-background p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setStockFilter("in_stock")}
              className={cn(
                "rounded-md px-2.5 py-1 font-medium transition-colors",
                stockFilter === "in_stock"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Còn hàng ({inStockCount})
            </button>
            <button
              type="button"
              onClick={() => setStockFilter("all")}
              className={cn(
                "rounded-md px-2.5 py-1 font-medium transition-colors",
                stockFilter === "all"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Tất cả ({allGroups.length})
            </button>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => void q.refetch()}
            disabled={q.isFetching}
            aria-label="Làm mới kệ sản phẩm"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", q.isFetching && "animate-spin")}
            />
          </Button>
        </div>
      </div>

      {/* Grid sản phẩm */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3 [scrollbar-width:thin]">
        {q.isLoading && allGroups.length === 0 ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="overflow-hidden rounded-xl border bg-muted/30 animate-pulse"
              >
                <div className="aspect-[4/3] w-full bg-muted" />
                <div className="space-y-1.5 p-2.5">
                  <div className="h-3.5 w-4/5 rounded bg-muted" />
                  <div className="h-3 w-1/2 rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleGroups.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
            <Package className="h-8 w-8 opacity-40" />
            <p>
              {stockFilter === "in_stock"
                ? "Chưa có sản phẩm nào còn tồn tại cửa hàng này."
                : "Chưa có sản phẩm active."}
            </p>
            {stockFilter === "in_stock" && allGroups.length > 0 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStockFilter("all")}
              >
                Xem tất cả ({allGroups.length})
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
            {visibleGroups.map((g) => {
              const firstHit = g.variants[0];
              if (!firstHit) return null;
              const out = g.total_stock <= 0;
              const inCartQty = g.variants.reduce(
                (sum, v) => sum + (cartQtyByVariant[v.variant_id] ?? 0),
                0,
              );
              const quickSpecs = (firstHit.specs ?? [])
                .slice(0, 3)
                .map((s) => s.value)
                .filter(Boolean)
                .join(" · ");

              return (
                <button
                  key={g.product_id ?? firstHit.variant_id}
                  type="button"
                  disabled={out}
                  onClick={() => handleCardClick(g)}
                  title={g.product_name ?? firstHit.display_name}
                  className={cn(
                    "group relative flex flex-col overflow-hidden rounded-xl border bg-card text-left transition-all",
                    out
                      ? "cursor-not-allowed opacity-50 grayscale-[40%]"
                      : "hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-md active:translate-y-0",
                    inCartQty > 0 && "border-primary ring-2 ring-primary/20",
                  )}
                >
                  {/* Ảnh sản phẩm */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted/40">
                    {g.thumbnail_url ? (
                      <Image
                        src={g.thumbnail_url}
                        alt={g.product_name ?? ""}
                        fill
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                        sizes="(max-width: 640px) 50vw, (max-width: 1280px) 25vw, 220px"
                        unoptimized
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-muted-foreground/50">
                        <Package className="h-8 w-8" />
                      </div>
                    )}

                    {/* Badge tồn kho */}
                    <span
                      className={cn(
                        "absolute right-1.5 top-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-xs",
                        out
                          ? "bg-slate-900/80 text-rose-200"
                          : "bg-emerald-600/95 text-white",
                      )}
                    >
                      {out ? "Hết hàng" : `Còn ${g.total_stock}`}
                    </span>

                    {/* Badge đang có trong giỏ */}
                    {inCartQty > 0 ? (
                      <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground shadow-sm">
                        <Check className="h-3 w-3" />×{inCartQty}
                      </span>
                    ) : null}

                    {/* Badge nhiều phiên bản */}
                    {g.variant_count > 1 ? (
                      <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                        <Layers className="h-2.5 w-2.5" />
                        {g.variant_count} bản
                      </span>
                    ) : null}
                  </div>

                  {/* Thông tin */}
                  <div className="flex flex-1 flex-col justify-between gap-1.5 p-2.5">
                    <div>
                      <p className="line-clamp-2 text-xs font-semibold leading-snug text-foreground">
                        {g.product_name ?? firstHit.display_name}
                      </p>
                      {quickSpecs ? (
                        <p className="mt-0.5 truncate text-[10.5px] text-muted-foreground">
                          {quickSpecs}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex items-center justify-between gap-1 pt-0.5">
                      <span className="truncate text-sm font-extrabold tabular-nums text-primary">
                        {formatVND(
                          g.min_price > 0 && g.max_price > g.min_price
                            ? g.min_price
                            : firstHit.selling_price,
                        )}
                        {g.max_price > g.min_price && g.min_price > 0 ? "+" : ""}
                      </span>
                      {!out ? (
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                          <Plus className="h-3.5 w-3.5" />
                        </span>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Dialog chọn cấu hình khi sản phẩm có nhiều biến thể còn hàng */}
      <Dialog
        open={Boolean(pickingGroup)}
        onOpenChange={(open) => {
          if (!open) setPickingGroup(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="truncate">
              {pickingGroup?.product_name ?? "Chọn cấu hình"}
            </DialogTitle>
            <DialogDescription>
              Chọn phiên bản muốn thêm vào hoá đơn.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
            {(pickingGroup?.variants ?? []).map((v) => {
              const out = v.stock <= 0;
              const qtyInCart = cartQtyByVariant[v.variant_id] ?? 0;
              return (
                <button
                  key={v.variant_id}
                  type="button"
                  disabled={out}
                  onClick={() => {
                    onPick(v);
                    setPickingGroup(null);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors",
                    out
                      ? "cursor-not-allowed opacity-50"
                      : "hover:border-primary hover:bg-primary/5",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {v.variant_name || v.display_name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      <span className="font-mono">{v.sku ?? "—"}</span>
                      {" · "}
                      <span className={out ? "text-destructive" : "text-emerald-600 font-medium"}>
                        {out ? "Hết hàng" : `Còn ${v.stock}`}
                      </span>
                      {qtyInCart > 0 ? ` · Trong giỏ ×${qtyInCart}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-bold tabular-nums text-primary">
                    {formatVND(v.selling_price)}
                  </span>
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      {q.isFetching && !q.isLoading ? (
        <div className="pointer-events-none sr-only">
          <Loader2 className="h-3 w-3 animate-spin" />
        </div>
      ) : null}
    </div>
  );
}
