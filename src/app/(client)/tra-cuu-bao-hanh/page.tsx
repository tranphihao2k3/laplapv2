"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  Search,
  Shield,
  ShieldCheck,
  Phone,
  Package,
  AlertCircle,
  CheckCircle2,
  Clock,
  MapPin,
  Headphones,
  ScanLine,
  ShoppingBag,
  Wrench,
  Timer,
  Copy,
  Check,
  X,
  Sparkles,
  Loader2,
  CalendarDays,
  Receipt,
  Award,
  UserCheck,
} from "lucide-react";
import { useStoreSettings } from "@/components/client/layout/use-store-settings";
import { StoreMapSection } from "@/components/client/shared/store-map-section";
import { cn } from "@/lib/utils";

type WarrantyItem = {
  id: string;
  product_name: string;
  product_sku: string | null;
  serial_number: string | null;
  order_number: string | null;
  purchase_date: string;
  warranty_start: string;
  warranty_end: string;
  warranty_months: number;
  status: string;
  days_left: number | null;
  warranty_type: "sold" | "repair" | "extension";
};

type WarrantyResponse = {
  customer: { full_name: string | null; phone: string | null } | null;
  warranties: WarrantyItem[];
  total: number;
  sold_warranties: WarrantyItem[];
  repair_warranties: WarrantyItem[];
  sold_total: number;
  repair_total: number;
};

type FilterTab = "all" | "sold" | "repair" | "active";

function fmtDate(d: string) {
  try {
    return new Date(d).toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return d;
  }
}

type StatusInfo = {
  label: string;
  topBar: string;
  gradientBar: string;
  badge: string;
  dot: string;
};

function statusInfo(status: string, daysLeft: number | null): StatusInfo {
  if (status === "voided") {
    return {
      label: "Đã hủy bảo hành",
      topBar: "from-rose-500 to-red-500",
      gradientBar: "from-rose-500 to-red-500",
      badge: "bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/40 dark:text-rose-300",
      dot: "bg-rose-500",
    };
  }
  if (status === "claimed") {
    return {
      label: "Đang xử lý bảo hành",
      topBar: "from-amber-400 to-orange-500",
      gradientBar: "from-amber-400 to-orange-500",
      badge: "bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-300",
      dot: "bg-amber-500",
    };
  }
  if (status === "expired" || (daysLeft !== null && daysLeft < 0)) {
    return {
      label: "Đã hết hạn",
      topBar: "from-slate-300 to-slate-400",
      gradientBar: "from-slate-300 to-slate-400 dark:from-slate-700 dark:to-slate-600",
      badge: "bg-slate-100 text-slate-600 ring-1 ring-slate-200 dark:bg-muted dark:text-muted-foreground",
      dot: "bg-slate-400",
    };
  }
  if (daysLeft !== null && daysLeft <= 30) {
    return {
      label: "Sắp hết hạn",
      topBar: "from-amber-400 to-orange-500",
      gradientBar: "from-amber-400 to-orange-500",
      badge: "bg-orange-50 text-orange-700 ring-1 ring-orange-200 dark:bg-orange-950/40 dark:text-orange-300",
      dot: "bg-orange-500",
    };
  }
  return {
    label: "Còn hiệu lực",
    topBar: "from-sky-500 via-blue-500 to-emerald-500",
    gradientBar: "from-sky-500 via-cyan-500 to-emerald-500",
    badge: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300",
    dot: "bg-emerald-500",
  };
}

function elapsedPct(w: WarrantyItem): number {
  try {
    const start = new Date(w.warranty_start).getTime();
    const end = new Date(w.warranty_end).getTime();
    const now = Date.now();
    if (end <= start) return 0;
    const pct = ((now - start) / (end - start)) * 100;
    return Math.max(0, Math.min(100, pct));
  } catch {
    return 0;
  }
}

function isWarrantyActive(w: WarrantyItem): boolean {
  if (w.status === "voided" || w.status === "expired") return false;
  if (w.days_left !== null && w.days_left < 0) return false;
  return true;
}

function CopyChip({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(`Đã sao chép ${label}: ${value}`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Không sao chép được");
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Bấm để sao chép ${label}`}
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600 transition-colors hover:border-sky-300 hover:bg-sky-50/70 hover:text-sky-800 dark:border-border dark:bg-muted dark:text-muted-foreground"
    >
      <span>
        {label}: <strong className="font-semibold text-slate-800 dark:text-foreground">{value}</strong>
      </span>
      {copied ? (
        <Check className="h-3 w-3 text-emerald-600" />
      ) : (
        <Copy className="h-3 w-3 opacity-60" />
      )}
    </button>
  );
}

/** Card chi tiết 1 phiếu bảo hành điện tử. */
function WarrantyCard({ w }: { w: WarrantyItem }) {
  const s = statusInfo(w.status, w.days_left);
  const pct = elapsedPct(w);
  const active = isWarrantyActive(w);

  const typeMeta =
    w.warranty_type === "repair"
      ? {
          icon: Wrench,
          label: "Sửa chữa",
          cls: "bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/40 dark:text-indigo-300",
        }
      : w.warranty_type === "extension"
        ? {
            icon: Timer,
            label: "Gia hạn",
            cls: "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300",
          }
        : {
            icon: ShoppingBag,
            label: "Bán máy",
            cls: "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/40 dark:text-sky-300",
          };
  const TypeIcon = typeMeta.icon;

  return (
    <article className="group relative overflow-hidden rounded-2xl border border-slate-200/85 bg-white text-slate-900 shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition-all duration-250 hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-[0_14px_30px_-14px_rgba(2,132,199,0.2)] dark:border-border dark:bg-card dark:text-card-foreground">
      {/* Top gradient accent bar */}
      <div className={cn("h-1 w-full bg-gradient-to-r", s.topBar)} />

      <div className="p-4 sm:p-5">
        {/* Header row */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-100 dark:bg-sky-950/40 dark:text-sky-300">
              <Package className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold leading-snug text-slate-900 sm:text-base dark:text-foreground">
                {w.product_name}
              </h3>
              {(w.product_sku || w.serial_number) && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {w.product_sku && <CopyChip label="SKU" value={w.product_sku} />}
                  {w.serial_number && <CopyChip label="S/N" value={w.serial_number} />}
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-row items-center gap-1.5 sm:flex-col sm:items-end">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold",
                s.badge,
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", s.dot, active && "animate-pulse")} />
              {s.label}
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                typeMeta.cls,
              )}
            >
              <TypeIcon className="h-3 w-3" />
              {typeMeta.label}
            </span>
          </div>
        </div>

        {/* Visual Timeline Box */}
        <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/90 p-3.5 sm:p-4 dark:border-border dark:bg-muted/40">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Ngày kích hoạt
              </p>
              <p className="mt-0.5 text-[13px] font-bold tabular-nums text-slate-800 dark:text-foreground">
                {fmtDate(w.warranty_start)}
              </p>
            </div>

            {w.days_left !== null && w.days_left >= 0 && (
              <div
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold shadow-2xs",
                  s.badge,
                )}
              >
                <Clock className="h-3.5 w-3.5" />
                Còn {w.days_left} ngày
              </div>
            )}

            {w.days_left !== null && w.days_left < 0 && (
              <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-200/80 px-3 py-1 text-xs font-bold text-slate-600 dark:bg-muted dark:text-muted-foreground">
                <AlertCircle className="h-3.5 w-3.5" />
                Hết hạn {Math.abs(w.days_left)} ngày
              </div>
            )}

            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Ngày hết hạn
              </p>
              <p className="mt-0.5 text-[13px] font-bold tabular-nums text-slate-800 dark:text-foreground">
                {fmtDate(w.warranty_end)}
              </p>
            </div>
          </div>

          <div className="relative py-1">
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-muted">
              <div
                className={cn(
                  "h-full rounded-full bg-gradient-to-r transition-all duration-700 ease-out",
                  s.gradientBar,
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
            {w.days_left !== null && w.days_left >= 0 && (
              <div
                className="absolute top-1/2 -ml-1.5 -translate-y-1/2"
                style={{ left: `${pct}%` }}
              >
                <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-white bg-sky-600 shadow-sm" />
              </div>
            )}
          </div>

          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>Đã sử dụng {Math.round(pct)}% thời hạn</span>
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              Xác thực điện tử
            </span>
          </div>
        </div>

        {/* Metadata Footer */}
        <div className="mt-3.5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3.5 text-sm dark:border-border sm:grid-cols-3">
          <div className="flex items-start gap-2">
            <Receipt className="mt-0.5 h-4 w-4 shrink-0 text-sky-600/80" />
            <div className="min-w-0">
              <p className="text-[11px] text-slate-400">Số hóa đơn</p>
              <p className="truncate font-mono text-xs font-semibold text-slate-800 dark:text-foreground">
                {w.order_number || "—"}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-sky-600/80" />
            <div>
              <p className="text-[11px] text-slate-400">Ngày mua</p>
              <p className="text-xs font-semibold tabular-nums text-slate-800 dark:text-foreground">
                {fmtDate(w.purchase_date)}
              </p>
            </div>
          </div>
          <div className="col-span-2 flex items-start gap-2 sm:col-span-1">
            <Award className="mt-0.5 h-4 w-4 shrink-0 text-sky-600/80" />
            <div>
              <p className="text-[11px] text-slate-400">Thời hạn bảo hành</p>
              <p className="text-xs font-semibold text-slate-800 dark:text-foreground">
                {w.warranty_months} tháng
              </p>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function WarrantyLookupPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<WarrantyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const { settings } = useStoreSettings();

  const hotline = settings?.hotline || settings?.phone || "097 890 96 07";
  const address = settings?.address || "Mang sản phẩm đến cửa hàng gần nhất";

  const runSearch = useCallback(async (term: string) => {
    const trimmed = term.trim();
    if (!trimmed) {
      setError("Vui lòng nhập số điện thoại mua hàng hoặc số Serial / IMEI");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setSearched(true);
    setFilterTab("all");

    try {
      const res = await fetch(`/api/warranty-lookup?q=${encodeURIComponent(trimmed)}`);
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Không tìm thấy thông tin bảo hành");
        return;
      }

      setResult(data);
    } catch {
      setError("Lỗi kết nối. Vui lòng thử lại sau.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q && q.trim()) {
      setSearchTerm(q.trim());
      void runSearch(q.trim());
    }
  }, [runSearch]);

  const stats = useMemo(() => {
    if (!result) return { active: 0, expiring: 0, expired: 0 };
    let active = 0;
    let expiring = 0;
    let expired = 0;
    for (const w of result.warranties) {
      if (!isWarrantyActive(w)) {
        expired += 1;
      } else if (w.days_left !== null && w.days_left <= 30) {
        expiring += 1;
        active += 1;
      } else {
        active += 1;
      }
    }
    return { active, expiring, expired };
  }, [result]);

  const visibleSold = useMemo(() => {
    if (!result) return [];
    if (filterTab === "repair") return [];
    if (filterTab === "active") return result.sold_warranties.filter(isWarrantyActive);
    return result.sold_warranties;
  }, [result, filterTab]);

  const visibleRepair = useMemo(() => {
    if (!result) return [];
    if (filterTab === "sold") return [];
    if (filterTab === "active") return result.repair_warranties.filter(isWarrantyActive);
    return result.repair_warranties;
  }, [result, filterTab]);

  return (
    <div className="min-h-screen bg-[#f6f9fd] pb-16 dark:bg-background">
      {/* Luminous Sapphire Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0b4f8a] via-[#1565c0] to-[#0284c7] text-white">
        <div
          aria-hidden
          className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-sky-300/25 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-cyan-200/20 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.8) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.8) 1px, transparent 1px)",
            backgroundSize: "36px 36px",
          }}
        />

        <div className="container relative mx-auto max-w-5xl px-4 pb-20 pt-10 text-center sm:pb-24 sm:pt-12">
          <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3.5 py-1 text-xs font-semibold text-white backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-amber-200" />
            <span>Bảo hành điện tử · Tra cứu tức thì 24/7</span>
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
            Tra cứu bảo hành <span className="text-amber-200">điện tử</span>
          </h1>

          <p className="mx-auto mt-2.5 max-w-xl text-xs leading-relaxed text-white/90 sm:text-sm">
            Kiểm tra nhanh tình trạng bảo hành máy bán ra &amp; dịch vụ sửa chữa bằng{" "}
            <strong className="font-bold text-white">Số điện thoại mua hàng</strong> hoặc{" "}
            <strong className="font-bold text-white">Serial / IMEI</strong>.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-white/90">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-amber-200" />
              Tra cứu 24/7 miễn phí
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-amber-200" />
              Đồng bộ trực tiếp từ POS
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-amber-200" />
              Hiển thị chi tiết hạn bảo hành
            </span>
          </div>
        </div>
      </section>

      <div className="container mx-auto max-w-5xl px-4">
        {/* Floating White Search Card */}
        <div className="relative z-10 -mt-12 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-[0_18px_40px_-16px_rgba(2,132,199,0.22)] dark:border-border dark:bg-card sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <ScanLine className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-sky-600/80" />
              <Input
                placeholder="Nhập SĐT mua hàng (VD: 0978909607) hoặc Serial / IMEI..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void runSearch(searchTerm)}
                className="h-12 rounded-xl border-slate-200 bg-slate-50/70 pl-11 pr-10 text-sm sm:text-base focus-visible:border-sky-400 focus-visible:bg-white focus-visible:ring-sky-200"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setError(null);
                  }}
                  aria-label="Xóa từ khóa"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <Button
              onClick={() => void runSearch(searchTerm)}
              disabled={loading}
              size="lg"
              className="h-12 rounded-xl bg-gradient-to-r from-sky-600 to-blue-600 px-7 text-sm font-bold text-white shadow-md shadow-sky-600/20 transition-all hover:from-sky-500 hover:to-blue-500 hover:shadow-lg sm:text-base"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4.5 w-4.5 animate-spin" />
                  Đang tìm...
                </>
              ) : (
                <>
                  <Search className="mr-2 h-4.5 w-4.5" />
                  Tra cứu ngay
                </>
              )}
            </Button>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
            <span>Hỗ trợ tra cứu bằng số điện thoại mua hàng, số Serial hoặc IMEI thiết bị.</span>
            <span className="hidden font-mono text-[11px] text-slate-400 sm:inline">
              Nhấn Enter để tìm nhanh
            </span>
          </div>
        </div>

        {/* Loading skeleton */}
        {loading && (
          <div className="mt-6 grid gap-5 lg:grid-cols-[310px_1fr]">
            <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />
            <div className="space-y-4">
              <div className="h-52 animate-pulse rounded-2xl bg-slate-200/70" />
              <div className="h-52 animate-pulse rounded-2xl bg-slate-200/60" />
            </div>
          </div>
        )}

        {/* Error */}
        {error && !loading && (
          <div className="mt-6 flex items-start gap-3.5 rounded-2xl border border-rose-200 bg-white p-4 shadow-2xs dark:border-rose-900/50 dark:bg-card">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="font-bold text-slate-900 dark:text-foreground">Không tìm thấy thông tin</p>
              <p className="mt-0.5 text-sm text-slate-600 dark:text-muted-foreground">{error}</p>
            </div>
          </div>
        )}

        {/* Results — Balanced 2-Column Dashboard Layout */}
        {result && !loading && (
          <div className="mt-6 grid gap-5 animate-in fade-in-0 slide-in-from-bottom-2 duration-300 lg:grid-cols-[300px_1fr] lg:items-start">
            {/* Left Sticky Sidebar: Customer Summary + Support */}
            <aside className="space-y-4 lg:sticky lg:top-20">
              {result.customer && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/85 bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] dark:border-border dark:bg-card">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sm">
                      <UserCheck className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                        Khách hàng
                      </p>
                      <p className="truncate text-base font-extrabold text-slate-900 dark:text-foreground">
                        {result.customer.full_name ?? "Khách hàng"}
                      </p>
                      {result.customer.phone && (
                        <p className="inline-flex items-center gap-1 font-mono text-xs text-slate-500">
                          <Phone className="h-3 w-3 text-sky-600" />
                          {result.customer.phone}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* 3 KPI Tiles */}
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <div className="rounded-xl border border-slate-100 bg-slate-50/90 px-2 py-2.5 text-center dark:border-border dark:bg-muted/50">
                      <p className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-foreground">
                        {result.total}
                      </p>
                      <p className="text-[10.5px] font-medium text-slate-500">Tổng phiếu</p>
                    </div>
                    <div className="rounded-xl border border-emerald-100 bg-emerald-50/80 px-2 py-2.5 text-center dark:border-emerald-900/40 dark:bg-emerald-950/30">
                      <p className="text-lg font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {stats.active}
                      </p>
                      <p className="text-[10.5px] font-medium text-emerald-700/80 dark:text-emerald-300">
                        Còn hạn
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-100 bg-slate-50/90 px-2 py-2.5 text-center dark:border-border dark:bg-muted/50">
                      <p className="text-lg font-extrabold tabular-nums text-slate-500">
                        {stats.expired}
                      </p>
                      <p className="text-[10.5px] font-medium text-slate-500">Hết hạn</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Quick Info Note */}
              <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200/80 bg-sky-50/70 p-4 text-xs leading-relaxed text-slate-600 dark:border-sky-900/40 dark:bg-sky-950/20 dark:text-muted-foreground">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                <p>
                  Khi mang máy đến bảo hành, bạn chỉ cần đọc{" "}
                  <strong className="font-semibold text-slate-900 dark:text-foreground">
                    Số điện thoại mua hàng
                  </strong>{" "}
                  hoặc mang theo máy có tem/serial để kỹ thuật viên kiểm tra ngay.
                </p>
              </div>

              {/* Support Card */}
              <div className="space-y-2.5 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] dark:border-border dark:bg-card">
                <a
                  href={`tel:${hotline.replace(/\s+/g, "")}`}
                  className="group flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3 transition-colors hover:border-sky-200 hover:bg-sky-50/60"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white">
                    <Headphones className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-500">Hotline bảo hành</p>
                    <p className="truncate text-sm font-extrabold text-slate-900 group-hover:text-sky-700">
                      {hotline}
                    </p>
                  </div>
                </a>
                <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <MapPin className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-500">Trung tâm tiếp nhận</p>
                    <p className="text-xs font-semibold leading-snug text-slate-800">{address}</p>
                  </div>
                </div>
              </div>
            </aside>

            {/* Right Main Column: Filter Tabs + Warranty List */}
            <div className="space-y-5">
              {result.warranties.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: "all", label: `Tất cả (${result.total})` },
                      ...(result.sold_total > 0
                        ? [{ id: "sold" as const, label: `Bán máy (${result.sold_total})` }]
                        : []),
                      ...(result.repair_total > 0
                        ? [{ id: "repair" as const, label: `Sửa chữa (${result.repair_total})` }]
                        : []),
                      { id: "active", label: `Còn hiệu lực (${stats.active})` },
                    ] as Array<{ id: FilterTab; label: string }>
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterTab(tab.id)}
                      className={cn(
                        "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all",
                        filterTab === tab.id
                          ? "border-sky-600 bg-sky-600 text-white shadow-xs"
                          : "border-slate-200 bg-white text-slate-600 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 dark:border-border dark:bg-card",
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}

              {result.warranties.length === 0 || (visibleSold.length === 0 && visibleRepair.length === 0) ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                  Không có phiếu bảo hành nào phù hợp với bộ lọc hiện tại.
                </div>
              ) : (
                <div className="space-y-6">
                  {/* BÁN MÁY */}
                  {visibleSold.length > 0 && (
                    <section className="space-y-3.5">
                      <div className="flex items-center gap-2.5">
                        <span className="h-5 w-1 rounded-full bg-gradient-to-b from-sky-500 to-blue-600" />
                        <div>
                          <h2 className="text-base font-extrabold text-slate-900 dark:text-foreground">
                            Bảo hành bán máy
                          </h2>
                          <p className="text-xs text-slate-500">
                            {visibleSold.length} sản phẩm · Bảo hành theo đơn mua hàng
                          </p>
                        </div>
                      </div>
                      <div className="space-y-3.5">
                        {visibleSold.map((w) => (
                          <WarrantyCard key={w.id} w={w} />
                        ))}
                      </div>
                    </section>
                  )}

                  {/* SỬA CHỮA / GIA HẠN */}
                  {visibleRepair.length > 0 && (
                    <section className="space-y-3.5">
                      <div className="flex items-center gap-2.5">
                        <span className="h-5 w-1 rounded-full bg-gradient-to-b from-indigo-500 to-violet-600" />
                        <div>
                          <h2 className="text-base font-extrabold text-slate-900 dark:text-foreground">
                            Bảo hành sửa chữa
                          </h2>
                          <p className="text-xs text-slate-500">
                            {visibleRepair.length} phiếu · Bảo hành linh kiện &amp; dịch vụ sau sửa
                          </p>
                        </div>
                      </div>
                      <div className="space-y-3.5">
                        {visibleRepair.map((w) => (
                          <WarrantyCard key={w.id} w={w} />
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Initial Empty State — 3-Step Guide + Support */}
        {!result && !loading && (
          <>
            {!error && !searched && (
              <div className="mt-7 grid gap-4 sm:grid-cols-3">
                {[
                  {
                    step: "01",
                    icon: ScanLine,
                    title: "Nhập thông tin",
                    desc: "Nhập SĐT mua hàng hoặc số Serial / IMEI trên thân máy",
                    tone: "bg-sky-50 text-sky-600",
                  },
                  {
                    step: "02",
                    icon: Search,
                    title: "Tra cứu tức thì",
                    desc: "Hệ thống tự động đối chiếu dữ liệu bảo hành điện tử từ POS",
                    tone: "bg-emerald-50 text-emerald-600",
                  },
                  {
                    step: "03",
                    icon: Shield,
                    title: "Xem chi tiết thời hạn",
                    desc: "Theo dõi ngày kích hoạt, ngày hết hạn & số ngày bảo hành còn lại",
                    tone: "bg-blue-50 text-blue-600",
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="group relative overflow-hidden rounded-2xl border border-slate-200/85 bg-white p-5 text-center shadow-[0_2px_8px_rgba(15,23,42,0.03)] transition-all hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md dark:border-border dark:bg-card"
                  >
                    <span className="absolute right-3.5 top-3 font-mono text-xs font-bold text-slate-300">
                      {item.step}
                    </span>
                    <div
                      className={cn(
                        "mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl",
                        item.tone,
                      )}
                    >
                      <item.icon className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-bold text-slate-900 dark:text-foreground">{item.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <a
                href={`tel:${hotline.replace(/\s+/g, "")}`}
                className="group flex items-center gap-3.5 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-[0_2px_8px_rgba(15,23,42,0.03)] transition-all hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md dark:border-border dark:bg-card"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 transition-colors group-hover:bg-sky-600 group-hover:text-white">
                  <Headphones className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">Hotline hỗ trợ bảo hành</p>
                  <p className="truncate text-base font-extrabold text-slate-900 dark:text-foreground">
                    {hotline}
                  </p>
                </div>
              </a>
              <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-[0_2px_8px_rgba(15,23,42,0.03)] dark:border-border dark:bg-card">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <MapPin className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">Trung tâm tiếp nhận bảo hành</p>
                  <p className="line-clamp-2 text-sm font-bold text-slate-900 dark:text-foreground">
                    {address}
                  </p>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Store Map for Warranty Drop-off */}
        <div className="mt-8">
          <StoreMapSection
            contained={false}
            title="Bản đồ trung tâm tiếp nhận bảo hành"
            subtitle="Mang máy trực tiếp đến cửa hàng và đọc SĐT mua hàng để kỹ thuật viên hỗ trợ kiểm tra nhanh."
          />
        </div>
      </div>
    </div>
  );
}
