"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Cpu,
  Wrench,
  MonitorSmartphone,
  Sparkles,
  Phone,
  MessageCircle,
  CheckCircle2,
  Star,
  Clock,
  ShieldCheck,
  Zap,
  ArrowRight,
  Tag,
  Search,
  X,
} from "lucide-react";
import type { PublicRepairService } from "@/app/api/public/repair-services/route";
import {
  REPAIR_SERVICE_CATEGORIES,
  formatServicePrice,
} from "@/lib/repair-services";
import { useStoreSettings } from "@/components/client/layout/use-store-settings";
import { cn } from "@/lib/utils";

type ServiceWithPosition = PublicRepairService & { position?: number };

const CATEGORY_ICONS = {
  Cpu,
  Wrench,
  MonitorSmartphone,
  Sparkles,
} as const;

const CATEGORY_THEMES: Record<
  string,
  {
    headerGrad: string;
    pillActive: string;
    pillIdle: string;
    priceBadge: string;
  }
> = {
  "thay-linh-kien": {
    headerGrad: "from-[#0b4f8a] to-[#0284c7]",
    pillActive: "border-sky-600 bg-sky-600 text-white",
    pillIdle: "border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700",
    priceBadge: "bg-sky-50 text-sky-700 ring-1 ring-sky-200/80",
  },
  "sua-phan-cung": {
    headerGrad: "from-[#1e3a8a] to-[#2563eb]",
    pillActive: "border-blue-600 bg-blue-600 text-white",
    pillIdle: "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700",
    priceBadge: "bg-blue-50 text-blue-700 ring-1 ring-blue-200/80",
  },
  "sua-phan-mem": {
    headerGrad: "from-[#0369a1] to-[#0891b2]",
    pillActive: "border-cyan-600 bg-cyan-600 text-white",
    pillIdle: "border-slate-200 bg-white text-slate-700 hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-700",
    priceBadge: "bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200/80",
  },
  "ve-sinh-nang-cap": {
    headerGrad: "from-[#0f766e] to-[#0d9488]",
    pillActive: "border-emerald-600 bg-emerald-600 text-white",
    pillIdle: "border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700",
    priceBadge: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80",
  },
};

const TRUST_BADGES = [
  {
    icon: ShieldCheck,
    title: "Bảo hành sau sửa chữa",
    desc: "Cam kết bảo hành linh kiện & công thợ minh bạch",
    accent: "bg-emerald-50 text-emerald-600",
  },
  {
    icon: Zap,
    title: "Sửa nhanh lấy liền",
    desc: "Vệ sinh, nâng RAM/SSD & lỗi nhẹ lấy ngay trong ngày",
    accent: "bg-sky-50 text-sky-600",
  },
  {
    icon: CheckCircle2,
    title: "Giá niêm yết rõ ràng",
    desc: "Báo giá trước khi làm, không phát sinh chi phí ẩn",
    accent: "bg-blue-50 text-blue-600",
  },
  {
    icon: Star,
    title: "Kỹ thuật viên 5+ năm",
    desc: "Chuyên sâu mọi dòng laptop Gaming, MacBook, Văn phòng",
    accent: "bg-amber-50 text-amber-600",
  },
];

function PriceChip({
  service,
  theme,
}: {
  service: ServiceWithPosition;
  theme: (typeof CATEGORY_THEMES)[string];
}) {
  const label = formatServicePrice(service);
  const isContact = service.price_type === "contact" || label === "Liên hệ";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[13px] font-extrabold tabular-nums",
        isContact ? "bg-slate-100 text-slate-500" : theme.priceBadge,
      )}
    >
      {!isContact && <Tag className="h-3 w-3 shrink-0" />}
      <span>{label}</span>
      {service.unit && !isContact && (
        <span className="text-[11px] font-medium opacity-75">/{service.unit}</span>
      )}
    </span>
  );
}

function ServiceRow({
  service,
  catSlug,
}: {
  service: ServiceWithPosition;
  catSlug: string;
}) {
  const theme = CATEGORY_THEMES[catSlug] ?? CATEGORY_THEMES["thay-linh-kien"];

  return (
    <div className="group flex flex-col justify-between gap-2.5 p-4 transition-colors hover:bg-sky-50/40 dark:hover:bg-muted/40 sm:flex-row sm:items-center sm:gap-4 sm:px-6">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {service.is_featured && (
            <Star className="h-4 w-4 shrink-0 fill-amber-400 text-amber-500" />
          )}
          <h3 className="text-sm font-bold text-slate-900 transition-colors group-hover:text-sky-700 dark:text-foreground sm:text-[15px]">
            {service.name}
          </h3>
        </div>
        {(service.description || service.warranty_text) && (
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-muted-foreground">
            {service.description && <span>{service.description}</span>}
            {service.warranty_text && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                <Clock className="h-3 w-3" />
                BH: {service.warranty_text}
              </span>
            )}
          </div>
        )}
      </div>
      <div className="shrink-0 text-left sm:text-right">
        <PriceChip service={service} theme={theme} />
      </div>
    </div>
  );
}

function CategorySection({
  cat,
  services,
}: {
  cat: (typeof REPAIR_SERVICE_CATEGORIES)[number];
  services: ServiceWithPosition[];
}) {
  const theme = CATEGORY_THEMES[cat.slug] ?? CATEGORY_THEMES["thay-linh-kien"];
  const Icon = CATEGORY_ICONS[cat.icon as keyof typeof CATEGORY_ICONS] ?? Wrench;

  if (services.length === 0) return null;

  return (
    <section id={`cat-${cat.slug}`} className="scroll-mt-24">
      <div className="overflow-hidden rounded-2xl border border-slate-200/85 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.03)] dark:border-border dark:bg-card">
        <div
          className={cn(
            "relative flex items-center gap-3.5 bg-gradient-to-r px-5 py-4 text-white sm:px-6",
            theme.headerGrad,
          )}
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur-sm">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold tracking-tight sm:text-lg">{cat.label}</h2>
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold">
                {services.length} dịch vụ
              </span>
            </div>
            <p className="mt-0.5 text-xs text-white/85">{cat.blurb}</p>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-border">
          {services.map((s) => (
            <ServiceRow key={s.id} service={s} catSlug={cat.slug} />
          ))}
        </div>
      </div>
    </section>
  );
}

function SkeletonGrid() {
  return (
    <div className="space-y-6">
      {[1, 2, 3].map((g) => (
        <div
          key={g}
          className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white"
        >
          <div className="h-20 animate-pulse bg-slate-200/80" />
          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center justify-between p-4 sm:px-6">
                <div className="space-y-2">
                  <div className="h-4 w-48 animate-pulse rounded bg-slate-200/70" />
                  <div className="h-3 w-32 animate-pulse rounded bg-slate-100" />
                </div>
                <div className="h-8 w-24 animate-pulse rounded-xl bg-slate-200/70" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function RepairServicesClient() {
  const [activeTab, setActiveTab] = useState<string | "all">("all");
  const [searchTerm, setSearchTerm] = useState("");
  const { settings } = useStoreSettings();

  const hotline = settings?.hotline || settings?.phone || "097 890 96 07";
  const digits = hotline.replace(/[^\d]/g, "");
  const telHref = `tel:${digits || "0978909607"}`;
  const zaloHref = `https://zalo.me/${digits || "0978909607"}`;

  const { data, isLoading } = useQuery<{ items: ServiceWithPosition[] }>({
    queryKey: ["public-repair-services"],
    queryFn: async () => {
      const res = await fetch("/api/public/repair-services");
      if (!res.ok) return { items: [] };
      return res.json();
    },
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const services = data?.items ?? [];

  const grouped = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return REPAIR_SERVICE_CATEGORIES.map((cat) => ({
      ...cat,
      items: services
        .filter((s) => {
          if (s.category !== cat.slug) return false;
          if (!q) return true;
          return (
            s.name.toLowerCase().includes(q) ||
            (s.description ?? "").toLowerCase().includes(q)
          );
        })
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
    })).filter((g) => g.items.length > 0);
  }, [services, searchTerm]);

  const filteredGroups = useMemo(() => {
    if (activeTab === "all") return grouped;
    return grouped.filter((g) => g.slug === activeTab);
  }, [grouped, activeTab]);

  const totalServices = services.length;

  return (
    <div className="bg-[#f6f9fd] dark:bg-background">
      {/* Luminous Sapphire Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0b4f8a] via-[#1565c0] to-[#0284c7] text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
            backgroundSize: "36px 36px",
          }}
        />
        <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-sky-300/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-cyan-200/20 blur-3xl" />

        <div className="container relative mx-auto max-w-5xl px-4 pb-16 pt-11 text-center sm:pb-20 sm:pt-14">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3.5 py-1 text-xs font-semibold text-white backdrop-blur-md">
            <Wrench className="h-3.5 w-3.5 text-amber-200" />
            <span>Trung tâm sửa chữa &amp; nâng cấp laptop Cần Thơ</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            Bảng giá{" "}
            <span className="text-amber-200">sửa chữa laptop</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-white/90 sm:text-base">
            Giá niêm yết minh bạch · Báo giá trước khi làm · Bảo hành sau sửa chữa.
            Kỹ thuật viên kinh nghiệm 5+ năm, xử lý mọi dòng laptop lấy liền tại Cần Thơ.
          </p>

          {/* CTA buttons */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <a
              href={telHref}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-sky-900 shadow-md transition-all hover:bg-sky-50 hover:shadow-lg"
            >
              <Phone className="h-4 w-4 text-sky-600" />
              Gọi ngay: {hotline}
            </a>
            <a
              href={zaloHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/15 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25"
            >
              <MessageCircle className="h-4 w-4" />
              Chat Zalo báo giá
            </a>
          </div>

          {/* Stats strip */}
          <div className="mx-auto mt-8 grid max-w-lg grid-cols-3 divide-x divide-white/15 rounded-2xl border border-white/20 bg-white/10 backdrop-blur-md">
            {[
              { value: "5+", label: "Năm kinh nghiệm" },
              { value: "10.000+", label: "Máy đã sửa" },
              { value: "99%", label: "Khách hài lòng" },
            ].map((s) => (
              <div key={s.label} className="py-3 text-center">
                <p className="text-xl font-extrabold text-white sm:text-2xl">{s.value}</p>
                <p className="mt-0.5 text-[11px] text-white/80">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4-Column Trust Strip */}
      <div className="container mx-auto -mt-8 max-w-5xl px-4">
        <div className="relative z-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_BADGES.map((b) => (
            <div
              key={b.title}
              className="flex items-start gap-3 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-[0_6px_20px_-10px_rgba(15,23,42,0.08)] dark:border-border dark:bg-card"
            >
              <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", b.accent)}>
                <b.icon className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-[13px] font-bold text-slate-900 dark:text-foreground">{b.title}</p>
                <p className="mt-0.5 text-[11.5px] leading-snug text-slate-500">{b.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto max-w-5xl px-4 py-8 sm:py-10">
        {/* Search + Category Filter Card */}
        <div className="mb-6 space-y-3 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-[0_2px_8px_rgba(15,23,42,0.03)] dark:border-border dark:bg-card">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm nhanh dịch vụ (VD: thay pin, màn hình, vệ sinh, cài Windows, nâng RAM...)"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-9 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-sky-400 focus:bg-white"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Xóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all",
                activeTab === "all"
                  ? "border-sky-600 bg-sky-600 text-white shadow-xs"
                  : "border-slate-200 bg-white text-slate-600 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700",
              )}
            >
              Tất cả ({totalServices})
            </button>
            {REPAIR_SERVICE_CATEGORIES.map((cat) => {
              const count = services.filter((s) => s.category === cat.slug).length;
              if (count === 0) return null;
              const theme = CATEGORY_THEMES[cat.slug] ?? CATEGORY_THEMES["thay-linh-kien"];
              const Icon = CATEGORY_ICONS[cat.icon as keyof typeof CATEGORY_ICONS] ?? Wrench;
              return (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => setActiveTab(cat.slug)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all",
                    activeTab === cat.slug ? theme.pillActive : theme.pillIdle,
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{cat.label}</span>
                  <span className="opacity-75">({count})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Service sections */}
        {isLoading ? (
          <SkeletonGrid />
        ) : filteredGroups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center text-slate-500">
            <Wrench className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            <p className="font-semibold text-slate-800">Không tìm thấy dịch vụ phù hợp</p>
            <p className="mt-1 text-sm">Thử từ khóa khác hoặc liên hệ trực tiếp để được báo giá nhanh.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {filteredGroups.map((cat) => (
              <CategorySection key={cat.slug} cat={cat} services={cat.items} />
            ))}
          </div>
        )}

        {/* Note block */}
        {!isLoading && (
          <div className="mt-8 rounded-2xl border border-amber-200/80 bg-amber-50/80 p-5 dark:border-amber-900/50 dark:bg-amber-950/30">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200">
              <CheckCircle2 className="h-4.5 w-4.5 text-amber-600" />
              Lưu ý về báo giá &amp; bảo hành
            </h3>
            <ul className="space-y-1.5 text-xs leading-relaxed text-amber-900/85 dark:text-amber-200/85 sm:text-[13px]">
              <li>• Giá niêm yết trên là giá công dịch vụ. Nếu cần thay linh kiện, kỹ thuật viên sẽ báo giá chi tiết trước khi làm.</li>
              <li>• Chỉ tiến hành sửa chữa sau khi <strong>khách hàng đồng ý báo giá</strong> — kiểm tra lỗi hoàn toàn miễn phí.</li>
              <li>• Bảo hành linh kiện và công thợ rõ ràng theo từng hạng mục, đồng bộ trên hệ thống bảo hành điện tử.</li>
            </ul>
          </div>
        )}

        {/* Cohesive Sapphire CTA Card */}
        <div className="mt-8 overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b4f8a] via-[#1565c0] to-[#0284c7] p-6 text-center text-white shadow-[0_18px_40px_-18px_rgba(2,132,199,0.55)] sm:p-10">
          <h2 className="text-xl font-extrabold sm:text-3xl">
            Laptop gặp sự cố? Mang đến kiểm tra miễn phí ngay!
          </h2>
          <p className="mx-auto mt-2.5 max-w-xl text-xs leading-relaxed text-white/90 sm:text-sm">
            Hỗ trợ vệ sinh, nâng cấp RAM/SSD lấy liền và sửa chữa nhanh trong ngày với hầu hết các lỗi thường gặp.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <a
              href={telHref}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-sky-900 shadow-md transition-all hover:bg-sky-50"
            >
              <Phone className="h-4 w-4 text-sky-600" />
              Gọi ngay: {hotline}
            </a>
            <Link
              href="/tra-cuu-bao-hanh"
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/15 px-6 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25"
            >
              Tra cứu bảo hành
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* Floating Mobile CTA */}
      <div className="fixed bottom-4 left-0 right-0 z-50 flex justify-center gap-2.5 px-4 sm:hidden">
        <a
          href={telHref}
          className="inline-flex max-w-xs flex-1 items-center justify-center gap-2 rounded-full bg-sky-600 px-5 py-3 text-sm font-bold text-white shadow-xl"
        >
          <Phone className="h-4 w-4" />
          Gọi ngay
        </a>
        <a
          href={zaloHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex max-w-xs flex-1 items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-bold text-sky-700 shadow-xl ring-1 ring-sky-200"
        >
          <MessageCircle className="h-4 w-4" />
          Chat Zalo
        </a>
      </div>
    </div>
  );
}
