"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Check,
  PackageX,
  Share2,
  Trash2,
  ArrowRight,
  Scale,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { MAX_COMPARE } from "@/lib/compare/fetch-products";
import type { ProductForCompare } from "@/lib/compare/types";
import { useCompareStore, type CompareItem } from "@/stores/compare-store";
import { CompareTable } from "./compare-table";
import { ComparePicker } from "./compare-picker";

export function CompareClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const storeItems = useCompareStore((s) => s.items);
  const storeHydrated = useCompareStore((s) => s.hydrated);
  const setItems = useCompareStore((s) => s.setItems);

  const idsParam = searchParams.get("ids") ?? "";
  const ids = useMemo(
    () => idsParam.split(",").map((s) => s.trim()).filter(Boolean).slice(0, MAX_COMPARE),
    [idsParam],
  );

  const [onlyDiff, setOnlyDiff] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const pushIds = useCallback(
    (next: string[]) => {
      router.replace(next.length > 0 ? `/so-sanh?ids=${next.join(",")}` : "/so-sanh", {
        scroll: false,
      });
    },
    [router],
  );

  // Tự động đồng bộ từ kho so sánh localStorage nếu người dùng mở /so-sanh mà chưa có ?ids=...
  const autoHydratedRef = useRef(false);
  useEffect(() => {
    if (!storeHydrated || autoHydratedRef.current) return;
    if (ids.length === 0 && storeItems.length > 0) {
      autoHydratedRef.current = true;
      pushIds(storeItems.map((i) => i.id).slice(0, MAX_COMPARE));
    }
  }, [storeHydrated, ids.length, storeItems, pushIds]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["compare", ids],
    queryFn: async (): Promise<ProductForCompare[]> => {
      const res = await fetch(`/api/public/products/compare?ids=${ids.join(",")}`);
      if (!res.ok) throw new Error("Không tải được dữ liệu so sánh");
      const json = (await res.json()) as { items: ProductForCompare[] };
      return json.items ?? [];
    },
    enabled: ids.length > 0,
    staleTime: 60_000,
  });

  const products = useMemo(() => data ?? [], [data]);

  const syncedRef = useRef("");
  useEffect(() => {
    if (isLoading || products.length === 0) return;
    const key = products.map((p) => p.id).join(",");
    if (syncedRef.current === key) return;
    syncedRef.current = key;
    setItems(
      products.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        image: p.image,
        price: p.price,
      })),
    );
  }, [products, isLoading, setItems]);

  const handlePick = useCallback(
    (item: CompareItem) => {
      if (ids.includes(item.id) || ids.length >= MAX_COMPARE) return;
      const next = [...ids, item.id];
      useCompareStore.getState().add(item);
      syncedRef.current = next.join(",");
      autoHydratedRef.current = true;
      pushIds(next);
    },
    [ids, pushIds],
  );

  const handleRemove = useCallback(
    (id: string) => {
      const next = ids.filter((x) => x !== id);
      useCompareStore.getState().remove(id);
      syncedRef.current = next.join(",");
      autoHydratedRef.current = true;
      pushIds(next);
    },
    [ids, pushIds],
  );

  const handleClear = useCallback(() => {
    useCompareStore.getState().clear();
    syncedRef.current = "";
    autoHydratedRef.current = true;
    pushIds([]);
  }, [pushIds]);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      toast.success("Đã sao chép đường dẫn bảng so sánh");
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      toast.error("Không sao chép được liên kết");
    }
  };

  if (ids.length === 0) {
    return <EmptyState selectedIds={ids} onPick={handlePick} />;
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full rounded-2xl" />
        <Skeleton className="h-[480px] w-full rounded-2xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white py-16 text-center shadow-2xs">
        <PackageX className="h-10 w-10 text-slate-400" />
        <p className="text-sm text-slate-600">Không tải được dữ liệu so sánh.</p>
        <Button variant="outline" className="rounded-xl" onClick={() => window.location.reload()}>
          Thử lại
        </Button>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <EmptyState
        selectedIds={[]}
        onPick={handlePick}
        note="Sản phẩm trong đường dẫn không còn tồn tại hoặc đã ngừng bán."
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Control Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-[0_2px_8px_rgba(15,23,42,0.03)] dark:border-border dark:bg-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
            <Scale className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-foreground">
              Đang so sánh <span className="text-sky-600">{products.length}/{MAX_COMPARE}</span> laptop
            </p>
            <p className="text-xs text-slate-500">
              {products.length < MAX_COMPARE
                ? `Bạn có thể thêm ${MAX_COMPARE - products.length} máy nữa ngay trên bảng.`
                : "Đã chọn đủ tối đa 3 mẫu laptop."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {products.length >= 2 && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-1.5">
              <Switch id="only-diff" checked={onlyDiff} onCheckedChange={setOnlyDiff} />
              <Label htmlFor="only-diff" className="cursor-pointer text-xs font-semibold text-slate-700">
                Chỉ hiện điểm khác nhau
              </Label>
            </div>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={handleShare}
            className="h-9 rounded-xl border-slate-200 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
          >
            {copiedLink ? (
              <>
                <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                Đã sao chép
              </>
            ) : (
              <>
                <Share2 className="mr-1.5 h-3.5 w-3.5 text-sky-600" />
                Chia sẻ
              </>
            )}
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleClear}
            className="h-9 rounded-xl text-xs font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="mr-1.5 h-3.5 w-3.5" />
            Xoá hết
          </Button>
        </div>
      </div>

      {/* Main Comparison Table (luôn hiển thị luôn cột + Thêm máy khi < MAX_COMPARE) */}
      <CompareTable
        products={products}
        onlyDiff={onlyDiff}
        onRemove={handleRemove}
        onPick={handlePick}
        selectedIds={ids}
      />
    </div>
  );
}

function EmptyState({
  note,
  selectedIds,
  onPick,
}: {
  note?: string;
  selectedIds: string[];
  onPick: (item: CompareItem) => void;
}) {
  return (
    <div className="rounded-3xl border border-slate-200/85 bg-white p-6 shadow-[0_4px_20px_-10px_rgba(15,23,42,0.05)] dark:border-border dark:bg-card sm:p-8">
      <div className="mx-auto max-w-xl text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
          <Scale className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl dark:text-foreground">
          Chọn laptop để bắt đầu so sánh
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-500 sm:text-sm">
          {note ??
            "Bấm vào một trong các ô bên dưới để tìm và thêm nhanh tối đa 3 mẫu laptop, hoặc bấm nút “So sánh” trực tiếp trên từng sản phẩm."}
        </p>
      </div>

      {/* 3 Interactive Quick Picker Slots */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((slot) => (
          <div key={slot} className="space-y-1.5">
            <p className="text-center text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Máy số {slot}
            </p>
            <ComparePicker
              selectedIds={selectedIds}
              onPick={onPick}
              className="min-h-[190px] rounded-2xl border-sky-200/90 bg-sky-50/30 hover:border-sky-400 hover:bg-sky-50/70"
            />
          </div>
        ))}
      </div>

      <div className="mt-6 flex justify-center">
        <Button asChild variant="outline" className="rounded-xl border-slate-200 text-xs font-semibold text-sky-700 hover:border-sky-300 hover:bg-sky-50">
          <Link href="/products?kind=laptop">
            Xem danh sách toàn bộ laptop <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
