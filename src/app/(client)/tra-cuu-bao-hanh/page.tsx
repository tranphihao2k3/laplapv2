"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
} from "lucide-react";
import { useStoreSettings } from "@/components/client/layout/use-store-settings";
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
  bar: string;
  gradientBar: string;
  badge: string;
  dot: string;
  text: string;
};

function statusInfo(status: string, daysLeft: number | null): StatusInfo {
  if (status === "voided") {
    return {
      label: "Đã hủy bảo hành",
      bar: "bg-rose-500",
      gradientBar: "from-rose-500 to-red-500",
      badge: "bg-rose-500/10 text-rose-600 dark:text-rose-400 ring-1 ring-rose-500/25",
      dot: "bg-rose-500",
      text: "text-rose-600 dark:text-rose-400",
    };
  }
  if (status === "claimed") {
    return {
      label: "Đang xử lý bảo hành",
      bar: "bg-amber-500",
      gradientBar: "from-amber-400 to-orange-500",
      badge: "bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-1 ring-amber-500/25",
      dot: "bg-amber-500",
      text: "text-amber-600 dark:text-amber-400",
    };
  }
  if (status === "expired" || (daysLeft !== null && daysLeft < 0)) {
    return {
      label: "Đã hết hạn",
      bar: "bg-zinc-400",
      gradientBar: "from-zinc-300 to-zinc-400 dark:from-zinc-700 dark:to-zinc-600",
      badge: "bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 ring-1 ring-zinc-500/20",
      dot: "bg-zinc-400",
      text: "text-zinc-500",
    };
  }
  if (daysLeft !== null && daysLeft <= 30) {
    return {
      label: "Sắp hết hạn",
      bar: "bg-orange-500",
      gradientBar: "from-amber-400 to-orange-500",
      badge: "bg-orange-500/10 text-orange-700 dark:text-orange-300 ring-1 ring-orange-500/25",
      dot: "bg-orange-500",
      text: "text-orange-600 dark:text-orange-400",
    };
  }
  return {
    label: "Còn hiệu lực",
    bar: "bg-emerald-500",
    gradientBar: "from-emerald-400 via-teal-500 to-cyan-500",
    badge: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/25",
    dot: "bg-emerald-500",
    text: "text-emerald-600 dark:text-emerald-400",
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
      className="inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-muted/60 px-2 py-0.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:bg-muted hover:text-foreground"
    >
      <span>
        {label}: <strong className="font-semibold text-foreground">{value}</strong>
      </span>
      {copied ? (
        <Check className="h-3 w-3 text-emerald-500" />
      ) : (
        <Copy className="h-3 w-3 opacity-60" />
      )}
    </button>
  );
}

/** Card chi tiết 1 bảo hành — giao diện phiếu bảo hành điện tử. */
function WarrantyCard({ w }: { w: WarrantyItem }) {
  const s = statusInfo(w.status, w.days_left);
  const pct = elapsedPct(w);
  const active = isWarrantyActive(w);

  const typeMeta =
    w.warranty_type === "repair"
      ? {
          icon: Wrench,
          label: "Sửa chữa",
          cls: "bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/20",
        }
      : w.warranty_type === "extension"
        ? {
            icon: Timer,
            label: "Gia hạn",
            cls: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20",
          }
        : {
            icon: ShoppingBag,
            label: "Bán máy",
            cls: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20",
          };
  const TypeIcon = typeMeta.icon;

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-card text-card-foreground shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg">
      {/* Left accent stripe */}
      <div className={cn("absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b", s.gradientBar)} />

      {/* Subtle ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-20 -top-20 h-44 w-44 rounded-full bg-primary/[0.04] blur-2xl transition-opacity group-hover:opacity-100"
      />

      <div className="relative p-5 pl-6 sm:p-6 sm:pl-7">
        {/* Header row */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-gradient-to-br from-muted/80 to-muted/30 shadow-inner">
              <Package className="h-6 w-6 text-primary/80" />
            </div>
            <div className="min-w-0 pt-0.5">
              <h3 className="text-base font-bold leading-snug text-foreground sm:text-lg">
                {w.product_name}
              </h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {w.product_sku && <CopyChip label="SKU" value={w.product_sku} />}
                {w.serial_number && <CopyChip label="S/N" value={w.serial_number} />}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-row items-center gap-2 sm:flex-col sm:items-end">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold shadow-sm",
                s.badge,
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  s.dot,
                  active && "animate-pulse",
                )}
              />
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

        {/* Visual Timeline */}
        <div className="mt-5 rounded-xl border border-border/70 bg-muted/35 p-4 sm:p-5">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Ngày kích hoạt
              </p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
                {fmtDate(w.warranty_start)}
              </p>
            </div>

            {w.days_left !== null && w.days_left >= 0 && (
              <div
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold shadow-sm sm:text-sm",
                  s.badge,
                )}
              >
                <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Còn {w.days_left} ngày
              </div>
            )}

            {w.days_left !== null && w.days_left < 0 && (
              <div className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3.5 py-1 text-xs font-bold text-muted-foreground ring-1 ring-border sm:text-sm">
                <AlertCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Hết hạn {Math.abs(w.days_left)} ngày
              </div>
            )}

            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Ngày hết hạn
              </p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
                {fmtDate(w.warranty_end)}
              </p>
            </div>
          </div>

          <div className="relative py-1">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted ring-1 ring-inset ring-border/60">
              <div
                className={cn(
                  "h-full rounded-full bg-gradient-to-r transition-all duration-1000 ease-out",
                  s.gradientBar,
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
            {w.days_left !== null && w.days_left >= 0 && (
              <div
                className="absolute top-1/2 -ml-2 -translate-y-1/2"
                style={{ left: `${pct}%` }}
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-full border-2 border-background bg-foreground shadow-md">
                  <span className="h-1.5 w-1.5 rounded-full bg-background" />
                </span>
              </div>
            )}
          </div>

          <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Đã sử dụng {Math.round(pct)}% thời hạn</span>
            <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              Xác thực điện tử
            </span>
          </div>
        </div>

        {/* Info grid */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border/70 pt-4 text-sm sm:grid-cols-3">
          <div className="flex items-start gap-2">
            <Receipt className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <div>
              <p className="text-[11px] text-muted-foreground">Số hóa đơn</p>
              <p className="font-mono text-xs font-semibold text-foreground sm:text-sm">
                {w.order_number || "—"}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <div>
              <p className="text-[11px] text-muted-foreground">Ngày mua</p>
              <p className="text-xs font-semibold tabular-nums text-foreground sm:text-sm">
                {fmtDate(w.purchase_date)}
              </p>
            </div>
          </div>
          <div className="col-span-2 flex items-start gap-2 sm:col-span-1">
            <Award className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <div>
              <p className="text-[11px] text-muted-foreground">Thời hạn bảo hành</p>
              <p className="text-xs font-semibold text-foreground sm:text-sm">
                {w.warranty_months} tháng
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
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
      setError("Vui lòng nhập số serial/IMEI hoặc số điện thoại");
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

  // Hỗ trợ ?q=... trên URL để chia sẻ/mở nhanh kết quả tra cứu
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
    <div className="min-h-screen bg-background">
      {/* Aurora Hero */}
      <section className="relative overflow-hidden border-b border-border/60 bg-gradient-to-br from-slate-950 via-zinc-900 to-slate-950 text-white">
        {/* Glow orbs */}
        <div
          aria-hidden
          className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-emerald-500/20 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-sky-500/20 blur-3xl"
        />
        {/* Subtle grid */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.2) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />

        <div className="container relative mx-auto max-w-4xl px-4 pb-24 pt-12 text-center sm:pb-28 sm:pt-16">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-gradient-to-br from-emerald-400/20 to-sky-400/20 shadow-[0_0_40px_-8px_rgba(16,185,129,0.5)] backdrop-blur">
            <ShieldCheck className="h-8 w-8 text-emerald-300" />
          </div>

          <Badge className="mb-3 border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-emerald-200 hover:bg-emerald-400/15">
            <Sparkles className="mr-1.5 h-3 w-3" />
            Bảo hành điện tử · Tra cứu tức thì
          </Badge>

          <h1 className="bg-gradient-to-r from-white via-white to-emerald-200 bg-clip-text text-3xl font-extrabold tracking-tight text-transparent sm:text-5xl">
            Tra cứu bảo hành
          </h1>

          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Kiểm tra nhanh tình trạng bảo hành máy bán ra &amp; dịch vụ sửa chữa bằng{" "}
            <strong className="font-semibold text-white">Số điện thoại</strong> hoặc{" "}
            <strong className="font-semibold text-white">Serial / IMEI</strong>.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-300/90">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Tra cứu 24/7 miễn phí
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Đồng bộ trực tiếp từ POS
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Hiển thị chi tiết hạn bảo hành
            </span>
          </div>
        </div>
      </section>

      <div className="container mx-auto max-w-4xl px-4 pb-16">
        {/* Elevated Search Box */}
        <div className="relative z-10 -mt-16 rounded-2xl border border-border/80 bg-card/95 p-4 text-card-foreground shadow-[0_20px_50px_-15px_rgba(0,0,0,0.2)] backdrop-blur-xl sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <ScanLine className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Nhập SĐT mua hàng (VD: 0901234567) hoặc Serial / IMEI..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void runSearch(searchTerm)}
                className="h-12 rounded-xl border-border/80 bg-background pl-11 pr-10 text-base shadow-inner focus-visible:ring-2 focus-visible:ring-emerald-500/40"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setError(null);
                  }}
                  aria-label="Xóa từ khóa"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <Button
              onClick={() => void runSearch(searchTerm)}
              disabled={loading}
              size="lg"
              className="h-12 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-7 text-base font-semibold text-white shadow-md shadow-emerald-600/20 transition-all hover:from-emerald-500 hover:to-teal-500 hover:shadow-lg"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Đang tìm...
                </>
              ) : (
                <>
                  <Search className="mr-2 h-5 w-5" />
                  Tra cứu ngay
                </>
              )}
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
            <span>Hỗ trợ tra cứu bằng số điện thoại, số Serial hoặc IMEI thiết bị.</span>
            <span className="hidden font-mono text-[11px] sm:inline">Nhấn Enter để tìm nhanh</span>
          </div>
        </div>

        {/* Loading skeleton */}
        {loading && (
          <div className="mt-8 space-y-4">
            <div className="h-24 animate-pulse rounded-2xl bg-muted/70" />
            <div className="h-56 animate-pulse rounded-2xl bg-muted/60" />
          </div>
        )}

        {/* Error */}
        {error && !loading && (
          <div className="mt-6 flex items-start gap-3.5 rounded-2xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/50 dark:bg-rose-950/20">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-foreground">Không tìm thấy thông tin</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{error}</p>
            </div>
          </div>
        )}

        {/* Results */}
        {result && !loading && (
          <div className="mt-7 space-y-6 animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
            {/* Customer Summary Card */}
            {result.customer && (
              <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-card via-card to-muted/40 p-5 shadow-sm">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500/15 to-sky-500/15 text-emerald-600 ring-1 ring-emerald-500/20 dark:text-emerald-400">
                      <Phone className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Khách hàng
                      </p>
                      <p className="truncate text-lg font-bold text-foreground">
                        {result.customer.full_name ?? "Khách hàng"}
                      </p>
                      {result.customer.phone && (
                        <p className="font-mono text-sm text-muted-foreground">
                          {result.customer.phone}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Quick stats */}
                  <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center">
                    <div className="rounded-xl border border-border/70 bg-background/80 px-3 py-2 text-center">
                      <p className="text-base font-bold tabular-nums text-foreground">{result.total}</p>
                      <p className="text-[11px] text-muted-foreground">Tổng phiếu</p>
                    </div>
                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-center">
                      <p className="text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {stats.active}
                      </p>
                      <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80">Còn hạn</p>
                    </div>
                    <div className="rounded-xl border border-border/70 bg-background/80 px-3 py-2 text-center">
                      <p className="text-base font-bold tabular-nums text-muted-foreground">
                        {stats.expired}
                      </p>
                      <p className="text-[11px] text-muted-foreground">Hết hạn</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Filter tabs */}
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
                        ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                        : "border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {result.warranties.length === 0 || (visibleSold.length === 0 && visibleRepair.length === 0) ? (
              <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-10 text-center text-sm text-muted-foreground">
                Không có phiếu bảo hành nào phù hợp với bộ lọc hiện tại.
              </div>
            ) : (
              <div className="space-y-7">
                {/* MUA MÁY */}
                {visibleSold.length > 0 && (
                  <section className="space-y-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/10 ring-1 ring-sky-500/20">
                        <ShoppingBag className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-foreground">Bảo hành bán máy</h2>
                        <p className="text-xs text-muted-foreground">
                          {visibleSold.length} sản phẩm · Bảo hành theo đơn mua hàng
                        </p>
                      </div>
                    </div>
                    <div className="space-y-4">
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
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/10 ring-1 ring-violet-500/20">
                        <Wrench className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-foreground">Bảo hành sửa chữa</h2>
                        <p className="text-xs text-muted-foreground">
                          {visibleRepair.length} phiếu · Bảo hành linh kiện &amp; dịch vụ sau sửa
                        </p>
                      </div>
                    </div>
                    <div className="space-y-4">
                      {visibleRepair.map((w) => (
                        <WarrantyCard key={w.id} w={w} />
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* Note */}
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-200/70 bg-emerald-50/50 p-4 dark:border-emerald-900/40 dark:bg-emerald-950/20">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <p className="text-sm text-muted-foreground">
                Khi mang máy đến bảo hành, bạn chỉ cần đọc{" "}
                <strong className="text-foreground">Số điện thoại mua hàng</strong> hoặc mang theo sản phẩm có tem/serial để kỹ thuật viên kiểm tra nhanh.
              </p>
            </div>
          </div>
        )}

        {/* Empty state — 3-step guide */}
        {!result && !error && !searched && !loading && (
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              {
                step: "01",
                icon: ScanLine,
                title: "Nhập thông tin",
                desc: "Nhập SĐT mua hàng hoặc số Serial / IMEI của máy",
                tone: "from-sky-500/15 to-sky-500/5 text-sky-600 dark:text-sky-400",
              },
              {
                step: "02",
                icon: Search,
                title: "Tra cứu tức thì",
                desc: "Hệ thống tự động đối chiếu dữ liệu bảo hành điện tử",
                tone: "from-emerald-500/15 to-emerald-500/5 text-emerald-600 dark:text-emerald-400",
              },
              {
                step: "03",
                icon: Shield,
                title: "Xem chi tiết",
                desc: "Theo dõi ngày kích hoạt, ngày hết hạn & số ngày còn lại",
                tone: "from-violet-500/15 to-violet-500/5 text-violet-600 dark:text-violet-400",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="group relative overflow-hidden rounded-2xl border border-border/80 bg-card p-5 text-center transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <span className="absolute right-3 top-2.5 font-mono text-xs font-bold text-muted-foreground/40">
                  {item.step}
                </span>
                <div
                  className={cn(
                    "mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ring-1 ring-border/50",
                    item.tone,
                  )}
                >
                  <item.icon className="h-5 w-5" />
                </div>
                <p className="font-semibold text-foreground">{item.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Support */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <a
            href={`tel:${hotline.replace(/\s+/g, "")}`}
            className="group flex items-center gap-3.5 rounded-2xl border border-border/80 bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-emerald-500/40 hover:shadow-md"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 transition-colors group-hover:bg-emerald-500 group-hover:text-white dark:text-emerald-400">
              <Headphones className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">Hotline hỗ trợ bảo hành</p>
              <p className="truncate font-bold text-foreground">{hotline}</p>
            </div>
          </a>
          <div className="flex items-center gap-3.5 rounded-2xl border border-border/80 bg-card p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <MapPin className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">Trung tâm tiếp nhận bảo hành</p>
              <p className="line-clamp-2 text-sm font-semibold text-foreground">{address}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
