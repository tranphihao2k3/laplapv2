"use client";

import Link from "next/link";
import Image from "next/image";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Briefcase,
  Cpu,
  Feather,
  Apple,
  GraduationCap,
  Laptop,
  MapPin,
  CreditCard,
  ShieldCheck,
  MonitorCheck,
  RefreshCw,
  Wrench,
  Gift,
  BadgeCheck,
  Star,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useHomeFilters, type PublicProduct } from "./use-home-data";
import { cn, formatCurrency } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Data helpers                                                        */
/* ------------------------------------------------------------------ */

type SidebarCategory = {
  label: string;
  href: string;
  icon: LucideIcon;
  accent: string;
};

const FALLBACK_CATEGORIES: SidebarCategory[] = [
  { label: "Laptop Gaming", href: "/products?kind=laptop&q=gaming", icon: Gamepad2, accent: "text-sky-600 bg-sky-50" },
  { label: "Laptop Văn Phòng", href: "/products?kind=laptop", icon: Briefcase, accent: "text-blue-600 bg-blue-50" },
  { label: "Đồ họa - Kỹ thuật", href: "/products?kind=laptop&q=rtx", icon: Cpu, accent: "text-cyan-700 bg-cyan-50" },
  { label: "Mỏng nhẹ Ultrabook", href: "/products?kind=laptop&sort=price_asc", icon: Feather, accent: "text-teal-600 bg-teal-50" },
  { label: "MacBook", href: "/products?kind=laptop&q=macbook", icon: Apple, accent: "text-slate-700 bg-slate-100" },
  { label: "Sinh viên", href: "/products?kind=laptop&maxPrice=15000000", icon: GraduationCap, accent: "text-emerald-600 bg-emerald-50" },
  { label: "Linh kiện PC", href: "/products?kind=pc_component", icon: Cpu, accent: "text-sky-700 bg-sky-50" },
];

function pickStyleForCategory(label: string, slug: string): { icon: LucideIcon; accent: string } {
  const s = `${label} ${slug}`.toLowerCase();
  if (s.includes("gaming")) return { icon: Gamepad2, accent: "text-sky-600 bg-sky-50" };
  if (s.includes("macbook") || s.includes("apple")) return { icon: Apple, accent: "text-slate-700 bg-slate-100" };
  if (s.includes("đồ họa") || s.includes("kỹ thuật") || s.includes("workstation"))
    return { icon: Cpu, accent: "text-cyan-700 bg-cyan-50" };
  if (s.includes("mỏng") || s.includes("ultrabook")) return { icon: Feather, accent: "text-teal-600 bg-teal-50" };
  if (s.includes("sinh viên")) return { icon: GraduationCap, accent: "text-emerald-600 bg-emerald-50" };
  if (s.includes("văn phòng") || s.includes("office")) return { icon: Briefcase, accent: "text-blue-600 bg-blue-50" };
  return { icon: Laptop, accent: "text-sky-600 bg-sky-50" };
}

type Segment = "macbook" | "gaming" | "office";

function detectSegment(p: PublicProduct): Segment {
  const text = `${p.name} ${Object.values(p.specs ?? {}).join(" ")}`.toLowerCase();
  if (/macbook|apple\s*m[1-4]|\bm1\b|\bm2\b|\bm3\b/.test(text)) return "macbook";
  if (/gaming|rtx|gtx|victus|nitro|bravo|tuf|loq|legion|rog|katana|sword|predator|omen|g15|rx\s?6/.test(text))
    return "gaming";
  return "office";
}

function extractQuickSpecs(specs?: Record<string, string>): string[] {
  if (!specs) return [];
  const entries = Object.entries(specs);
  const pick = (patterns: string[]) => {
    for (const pat of patterns) {
      const found = entries.find(([k, v]) => {
        if (!v || !String(v).trim()) return false;
        const lk = k.toLowerCase().trim();
        return lk === pat || lk.includes(pat);
      });
      if (found) {
        return String(found[1])
          .replace(/intel\s+core\s+/i, "")
          .replace(/amd\s+ryzen\s+/i, "Ryzen ")
          .replace(/nvidia\s+geforce\s+/i, "")
          .trim();
      }
    }
    return null;
  };
  return [
    pick(["cpu", "vi xử lý", "chip"]),
    pick(["ram", "bộ nhớ"]),
    pick(["ssd", "storage", "ổ cứng"]),
    pick(["vga", "gpu", "card đồ họa"]),
  ]
    .filter((x): x is string => Boolean(x))
    .slice(0, 4);
}

type SmartSlide = {
  id: string;
  tag: string;
  shortTag: string;
  title: string;
  accentLine: string;
  subtitle: string;
  specs: string[];
  cta: string;
  href: string;
  installmentHref: string;
  giftText: string;
  /** Màu glow (r,g,b) — vẽ bằng radial-gradient, rẻ hơn nhiều so với blur filter */
  glow: string;
  glow2: string;
  product?: PublicProduct;
};

function buildSlideForProduct(p: PublicProduct, index: number): SmartSlide {
  const seg = detectSegment(p);
  const specs = extractQuickSpecs(p.specs);
  const installmentHref = p.price > 0 ? `/tra-gop?price=${p.price}` : "/tra-gop";
  const base = {
    id: `slide-${p.id}`,
    title: p.name,
    specs,
    href: `/products/${p.slug}`,
    installmentHref,
    product: p,
  };

  if (seg === "macbook") {
    return {
      ...base,
      tag: "MacBook · Mỏng nhẹ cao cấp",
      shortTag: "MacBook",
      accentLine: "Thiết kế sang trọng, pin bền cả ngày",
      subtitle: "Ngoại hình tuyển chọn đẹp 99%, màn hình sắc nét, bao test 7 ngày & cài đặt trọn đời.",
      cta: "Xem chi tiết máy",
      giftText: "Tặng combo phụ kiện 400K+",
      glow: "56,189,248",
      glow2: "167,139,250",
    };
  }

  if (seg === "gaming") {
    return {
      ...base,
      tag: "Gaming · Đồ họa hiệu năng cao",
      shortTag: "Gaming",
      accentLine: "Chiến game mượt, render chuẩn xác",
      subtitle: "Tản nhiệt mát, nâng cấp RAM/SSD lấy liền tại cửa hàng, bảo hành điện tử minh bạch.",
      cta: "Xem cấu hình chi tiết",
      giftText: "Trả góp 0% · Duyệt 15 phút",
      glow: "59,130,246",
      glow2: "236,72,153",
    };
  }

  return {
    ...base,
    tag: index === 0 ? "Máy mới về · Tuyển chọn" : "Văn phòng · Sinh viên giá tốt",
    shortTag: index === 0 ? "Mới về" : "Văn phòng",
    accentLine: "Bền bỉ, mượt mà cho học tập & công việc",
    subtitle: "Kiểm tra 15 bước trước khi lên kệ, cài sẵn Windows & Office, bao test 7 ngày an tâm.",
    cta: "Xem máy này ngay",
    giftText: "Bao test 7 ngày miễn phí",
    glow: "14,165,233",
    glow2: "45,212,191",
  };
}

const SLIDE_DURATION_MS = 6000;

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export function HeroSection({ initialProducts }: { initialProducts?: PublicProduct[] }) {
  const { data: filtersData } = useHomeFilters();

  const sidebarCategories = useMemo<SidebarCategory[]>(() => {
    const raw = (filtersData?.categories ?? []).filter(
      (c) => c.parentSlug !== "pc-parts" && (c.count ?? 0) > 0,
    );
    if (raw.length < 3) return FALLBACK_CATEGORIES;
    const mapped: SidebarCategory[] = raw.slice(0, 6).map((c) => {
      const { icon, accent } = pickStyleForCategory(c.label, c.slug ?? "");
      return {
        label: c.label,
        href: `/products?kind=laptop&category=${encodeURIComponent(c.value)}`,
        icon,
        accent,
      };
    });
    mapped.push({ label: "Linh kiện PC", href: "/products?kind=pc_component", icon: Cpu, accent: "text-sky-700 bg-sky-50" });
    return mapped;
  }, [filtersData]);

  // Chọn tối đa 3 máy đại diện cho 3 phân khúc (Mới nhất, Gaming, MacBook/Văn phòng)
  const slides = useMemo<SmartSlide[]>(() => {
    const withImages = (initialProducts ?? []).filter((p) => Boolean(p.image));
    if (withImages.length === 0) {
      return [
        {
          id: "fallback",
          tag: "LapLap Cần Thơ · Tuyển chọn",
          shortTag: "LapLap",
          title: "Laptop chuẩn chất, hiệu năng vượt tầm giá",
          accentLine: "Kiểm tra 15 bước trước khi lên kệ",
          subtitle: "Bao test 7 ngày đổi trả, trả góp 0% và bảo hành tận tâm tại Cần Thơ.",
          specs: ["Bao test 7 ngày", "Trả góp 0%", "Cài đặt trọn đời"],
          cta: "Khám phá laptop ngay",
          href: "/products?kind=laptop",
          installmentHref: "/tra-gop",
          giftText: "Tặng combo phụ kiện 400K+",
          glow: "14,165,233",
          glow2: "45,212,191",
        },
      ];
    }

    const picked: PublicProduct[] = [];
    const usedIds = new Set<string>();
    const add = (p?: PublicProduct) => {
      if (p && !usedIds.has(p.id)) {
        usedIds.add(p.id);
        picked.push(p);
      }
    };
    add(withImages[0]);
    add(withImages.find((p) => !usedIds.has(p.id) && detectSegment(p) === "gaming"));
    add(
      withImages.find((p) => !usedIds.has(p.id) && detectSegment(p) === "macbook") ??
        withImages.find((p) => !usedIds.has(p.id) && detectSegment(p) === "office"),
    );
    for (const p of withImages) {
      if (picked.length >= 3) break;
      add(p);
    }
    return picked.map((p, idx) => buildSlideForProduct(p, idx));
  }, [initialProducts]);

  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = slides.length;
  const activeIdx = activeSlide % count;
  const current = slides[activeIdx] ?? slides[0];

  const goTo = (idx: number) => setActiveSlide(((idx % count) + count) % count);
  const handlePrev = () => goTo(activeIdx - 1);
  const handleNext = () => goTo(activeIdx + 1);

  const monthly =
    current.product && current.product.price > 0
      ? Math.ceil(current.product.price / 12 / 1000) * 1000
      : 0;

  return (
    <section className="relative w-full overflow-hidden border-b border-slate-200/70 bg-[#f3f7fc] pb-5 pt-3 dark:border-border dark:bg-muted/20">
      {/* Keyframes nội bộ — chỉ transform/opacity để GPU xử lý, không gây reflow */}
      <style>{`
        @keyframes heroProgress { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        @keyframes heroIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
        @keyframes heroFloat { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
        .hero-in > * { animation: heroIn .55s cubic-bezier(.2,.7,.2,1) both; }
        .hero-in > *:nth-child(2) { animation-delay: .05s; }
        .hero-in > *:nth-child(3) { animation-delay: .1s; }
        .hero-in > *:nth-child(4) { animation-delay: .15s; }
        .hero-in > *:nth-child(5) { animation-delay: .2s; }
        .hero-in > *:nth-child(6) { animation-delay: .25s; }
        @media (prefers-reduced-motion: reduce) {
          .hero-in > *, .hero-float { animation: none !important; }
        }
      `}</style>

      <div className="container">
        {/* Store strip */}
        <div className="mb-2.5 flex items-center justify-between text-xs text-slate-600 dark:text-muted-foreground">
          <div className="inline-flex items-center gap-1.5 font-medium">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <MapPin className="h-3.5 w-3.5 text-sky-600" />
            <span>LapLap Laptop · Cần Thơ · Đang mở cửa</span>
          </div>
          <Link
            href="/contact"
            className="inline-flex items-center gap-1 font-semibold text-sky-700 transition-colors hover:text-sky-800"
          >
            <span>Đến cửa hàng xem máy</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Mobile category strip */}
        <div className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] lg:hidden">
          {sidebarCategories.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.label}
                href={cat.href}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition-colors hover:border-sky-300 hover:text-sky-700"
              >
                <Icon className="h-3.5 w-3.5 text-sky-600" />
                <span>{cat.label}</span>
              </Link>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[220px_1fr_250px]">
          {/* ---------------- Col 1: Sidebar ---------------- */}
          <aside className="hidden flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.04)] dark:border-border dark:bg-card lg:flex">
            <div className="flex items-center gap-2 bg-gradient-to-r from-[#0b2a52] to-[#0c4a8a] px-3.5 py-2.5 text-white">
              <Laptop className="h-4 w-4 text-sky-300" />
              <span className="text-[13px] font-bold tracking-tight">Danh mục laptop</span>
            </div>
            <nav className="flex flex-1 flex-col justify-between gap-0.5 p-2">
              {sidebarCategories.map((cat) => {
                const Icon = cat.icon;
                return (
                  <Link
                    key={cat.label}
                    href={cat.href}
                    className="group flex items-center justify-between rounded-xl px-2 py-1.5 text-[13px] font-medium text-slate-700 transition-colors hover:bg-sky-50 hover:text-sky-700 dark:text-foreground dark:hover:bg-muted"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <span
                        className={cn(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-110",
                          cat.accent,
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">{cat.label}</span>
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-600" />
                  </Link>
                );
              })}
            </nav>
          </aside>

          {/* ---------------- Col 2: Spotlight slider ---------------- */}
          <div
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            className="group relative isolate flex min-h-[300px] flex-col overflow-hidden rounded-3xl bg-[#06142b] text-white shadow-[0_24px_50px_-24px_rgba(2,40,90,0.75)] sm:min-h-[370px]"
          >
            {/* Glow layers — mỗi slide 1 lớp, crossfade bằng opacity (không đổi gradient class → không giật) */}
            {slides.map((s, idx) => (
              <div
                key={`glow-${s.id}`}
                aria-hidden
                className={cn(
                  "pointer-events-none absolute inset-0 -z-10 transition-opacity duration-700",
                  idx === activeIdx ? "opacity-100" : "opacity-0",
                )}
                style={{
                  backgroundImage: `radial-gradient(60% 80% at 85% 35%, rgba(${s.glow},0.55), transparent 70%), radial-gradient(45% 60% at 10% 100%, rgba(${s.glow2},0.35), transparent 70%), linear-gradient(135deg, #06142b 0%, #0a2550 55%, #071a38 100%)`,
                }}
              />
            ))}
            {/* Grid lưới mảnh */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 -z-10 opacity-[0.06]"
              style={{
                backgroundImage:
                  "linear-gradient(rgba(255,255,255,0.9) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.9) 1px, transparent 1px)",
                backgroundSize: "32px 32px",
                maskImage: "radial-gradient(ellipse at 70% 40%, black 20%, transparent 75%)",
                WebkitMaskImage: "radial-gradient(ellipse at 70% 40%, black 20%, transparent 75%)",
              }}
            />

            {/* Main content */}
            <div className="relative grid flex-1 grid-cols-[1fr_38%] items-center gap-3 p-4 sm:grid-cols-[1.1fr_1fr] sm:gap-6 sm:p-6 lg:p-7">
              {/* Caption — key theo slide để chạy lại animation vào */}
              <div key={current.id} className="hero-in min-w-0 space-y-2.5 sm:space-y-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-sky-200 ring-1 ring-white/15 sm:text-[11px]">
                  <Zap className="h-3 w-3 fill-amber-300 text-amber-300" />
                  {current.tag}
                </span>

                <h1 className="line-clamp-2 text-lg font-black leading-[1.15] tracking-tight sm:text-[28px] lg:text-[32px]">
                  {current.title}
                </h1>

                <p className="bg-gradient-to-r from-amber-200 via-amber-300 to-orange-300 bg-clip-text text-[13px] font-bold text-transparent sm:text-base">
                  {current.accentLine}
                </p>

                {current.specs.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {current.specs.map((sp) => (
                      <span
                        key={sp}
                        className="rounded-md bg-white/10 px-2 py-0.5 text-[10.5px] font-semibold text-white/95 ring-1 ring-white/15 sm:text-[11.5px]"
                      >
                        {sp}
                      </span>
                    ))}
                  </div>
                )}

                {/* Price block */}
                {current.product && current.product.price > 0 ? (
                  <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
                    <div>
                      <div className="text-[10px] font-medium uppercase tracking-wider text-white/60">Giá chỉ</div>
                      <div className="text-xl font-black leading-none tracking-tight text-white sm:text-[28px]">
                        {formatCurrency(current.product.price)}
                      </div>
                    </div>
                    {monthly > 0 && (
                      <div className="hidden pb-0.5 text-[11.5px] text-white/75 sm:block">
                        hoặc trả góp từ{" "}
                        <span className="font-bold text-amber-300">{formatCurrency(monthly)}</span>/tháng
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="hidden max-w-md text-[13px] leading-relaxed text-white/80 sm:block">
                    {current.subtitle}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Link
                    href={current.href}
                    className="group/cta inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-300 to-orange-400 px-3.5 py-2 text-xs font-extrabold text-slate-900 shadow-[0_8px_24px_-8px_rgba(251,146,60,0.8)] transition-transform hover:-translate-y-0.5 sm:px-5 sm:py-2.5 sm:text-[13px]"
                  >
                    <span>{current.cta}</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover/cta:translate-x-0.5" />
                  </Link>
                  <Link
                    href={current.installmentHref}
                    className="hidden items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[13px] font-semibold text-white ring-1 ring-white/30 transition-colors hover:bg-white/10 sm:inline-flex"
                  >
                    <CreditCard className="h-4 w-4" />
                    <span>Trả góp 0%</span>
                  </Link>
                </div>
              </div>

              {/* Product visual — mọi ảnh slide xếp chồng, crossfade → chuyển slide tức thì, không nháy */}
              <div className="relative">
                {/* Halo sau máy */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-[-12%] rounded-full transition-[background] duration-700"
                  style={{ background: `radial-gradient(closest-side, rgba(${current.glow},0.55), transparent)` }}
                />
                <div className="hero-float relative [animation:heroFloat_6s_ease-in-out_infinite]">
                  <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-white shadow-[0_30px_60px_-20px_rgba(0,0,0,0.6)] ring-1 ring-white/20 sm:aspect-[4/3.2] sm:rounded-3xl">
                    {slides.map((s, idx) =>
                      s.product?.image ? (
                        <Image
                          key={`img-${s.id}`}
                          src={s.product.image}
                          alt={s.product.name}
                          fill
                          priority={idx === 0}
                          fetchPriority={idx === 0 ? "high" : "low"}
                          sizes="(max-width: 640px) 40vw, (max-width: 1024px) 45vw, 360px"
                          className={cn(
                            "object-cover transition-[opacity,transform] duration-700",
                            idx === activeIdx ? "scale-100 opacity-100" : "scale-105 opacity-0",
                          )}
                        />
                      ) : null,
                    )}
                    {!current.product?.image && (
                      <div className="flex h-full items-center justify-center bg-gradient-to-br from-sky-50 to-blue-100 text-sky-600">
                        <Laptop className="h-16 w-16" />
                      </div>
                    )}

                    {current.product && (
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-200" />
                        Sẵn hàng
                      </span>
                    )}
                    <span className="absolute bottom-2 right-2 hidden items-center gap-1 rounded-full bg-slate-900/75 px-2 py-0.5 text-[10px] font-semibold text-white sm:inline-flex">
                      <BadgeCheck className="h-3 w-3 text-sky-300" />
                      Ảnh thật tại shop
                    </span>
                  </div>

                  {/* Floating gift chip */}
                  <div className="absolute -bottom-3 left-1/2 hidden -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-slate-800 shadow-lg sm:inline-flex">
                    <Gift className="h-3.5 w-3.5 text-rose-500" />
                    {current.giftText}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom slide tabs + progress */}
            {count > 1 && (
              <div className="relative grid border-t border-white/10 bg-black/20" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
                {slides.map((s, idx) => {
                  const active = idx === activeIdx;
                  return (
                    <button
                      key={`tab-${s.id}`}
                      type="button"
                      onClick={() => goTo(idx)}
                      aria-label={`Xem ${s.title}`}
                      aria-current={active}
                      className={cn(
                        "relative flex min-w-0 items-center gap-2 px-3 py-2.5 text-left transition-colors sm:py-3",
                        active ? "bg-white/[0.07]" : "hover:bg-white/[0.04]",
                      )}
                    >
                      <span className="absolute inset-x-0 top-0 h-[2px] bg-white/10">
                        {active && (
                          <span
                            key={`p-${activeSlide}`}
                            className="block h-full origin-left bg-gradient-to-r from-amber-300 to-orange-400"
                            style={{
                              animation: `heroProgress ${SLIDE_DURATION_MS}ms linear forwards`,
                              animationPlayState: paused ? "paused" : "running",
                            }}
                            onAnimationEnd={() => setActiveSlide((p) => (p + 1) % count)}
                          />
                        )}
                      </span>
                      <span className="hidden text-[10px] font-black text-white/40 sm:block">0{idx + 1}</span>
                      <span className="min-w-0">
                        <span className={cn("block text-[10px] font-bold uppercase tracking-wider", active ? "text-amber-300" : "text-white/50")}>
                          {s.shortTag}
                        </span>
                        <span className={cn("hidden truncate text-xs font-semibold sm:block", active ? "text-white" : "text-white/60")}>
                          {s.title}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Prev / Next */}
            {count > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Banner trước"
                  className="absolute left-2 top-[42%] z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white opacity-0 ring-1 ring-white/20 transition-opacity hover:bg-white/20 group-hover:opacity-100 sm:flex"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Banner tiếp theo"
                  className="absolute right-2 top-[42%] z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white opacity-0 ring-1 ring-white/20 transition-opacity hover:bg-white/20 group-hover:opacity-100 sm:flex"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          {/* ---------------- Col 3: Promo cards ---------------- */}
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-1">
            <PromoCard
              href="/contact"
              icon={RefreshCw}
              badge="Đổi máy cùng LapLap"
              title="Thu cũ đổi mới"
              desc="Định giá nhanh · Trợ giá lên đời cao"
              cta="Tư vấn lên đời"
              tone="emerald"
            />
            <PromoCard
              href="/dich-vu-sua-chua"
              icon={Wrench}
              badge="Kỹ thuật tại cửa hàng"
              title="Sửa chữa & nâng cấp"
              desc="Nâng RAM · SSD · Vệ sinh lấy liền"
              cta="Xem dịch vụ"
              tone="sky"
            />
          </div>
        </div>

        {/* ---------------- Trust / utility bar ---------------- */}
        <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          {[
            { href: "/tra-gop", icon: CreditCard, label: "Trả góp 0%", sub: "Duyệt 15 phút · CCCD", accent: "from-sky-500 to-blue-600" },
            { href: "/tra-cuu-bao-hanh", icon: ShieldCheck, label: "Tra cứu bảo hành", sub: "Chỉ cần số điện thoại", accent: "from-emerald-500 to-teal-600" },
            { href: "/test-laptop", icon: MonitorCheck, label: "Kiểm tra laptop", sub: "Màn, phím, mic, camera", accent: "from-indigo-500 to-blue-600" },
            { href: "/about", icon: Star, label: "Bao test 7 ngày", sub: "Lỗi là đổi máy mới", accent: "from-amber-400 to-orange-500" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-3 py-2.5 shadow-[0_2px_8px_rgba(15,23,42,0.03)] transition-all hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md dark:border-border dark:bg-card sm:px-4 sm:py-3"
              >
                <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm transition-transform group-hover:scale-105", item.accent)}>
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-[12.5px] font-bold text-slate-800 group-hover:text-sky-700 dark:text-foreground sm:text-[13px]">
                    {item.label}
                  </div>
                  <p className="truncate text-[10.5px] text-slate-500 dark:text-muted-foreground sm:text-[11px]">{item.sub}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const PROMO_TONES = {
  emerald: {
    card: "from-emerald-500 via-teal-500 to-cyan-600",
    cta: "text-emerald-700",
  },
  sky: {
    card: "from-blue-600 via-sky-600 to-cyan-500",
    cta: "text-sky-700",
  },
} as const;

function PromoCard({
  href,
  icon: Icon,
  badge,
  title,
  desc,
  cta,
  tone,
}: {
  href: string;
  icon: LucideIcon;
  badge: string;
  title: string;
  desc: string;
  cta: string;
  tone: keyof typeof PROMO_TONES;
}) {
  const t = PROMO_TONES[tone];
  return (
    <Link
      href={href}
      className={cn(
        "group relative isolate flex flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br p-3.5 text-white shadow-[0_12px_30px_-16px_rgba(2,60,110,0.6)] transition-transform hover:-translate-y-0.5 sm:p-4",
        t.card,
      )}
    >
      {/* Watermark icon lớn — rẻ hơn blur */}
      <Icon
        aria-hidden
        className="pointer-events-none absolute -bottom-4 -right-4 -z-10 h-24 w-24 text-white/15 transition-transform duration-500 group-hover:rotate-12 group-hover:scale-110 sm:h-28 sm:w-28"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{ background: "radial-gradient(80% 60% at 0% 0%, rgba(255,255,255,0.25), transparent 60%)" }}
      />
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold ring-1 ring-white/25">
          <Icon className="h-3 w-3" />
          {badge}
        </span>
        <h3 className="mt-2 text-[15px] font-extrabold leading-tight tracking-tight sm:text-[17px]">{title}</h3>
        <p className="mt-0.5 text-[11px] leading-relaxed text-white/85 sm:text-[11.5px]">{desc}</p>
      </div>
      <div className={cn("mt-3 inline-flex w-fit items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-[11.5px] font-bold shadow-sm", t.cta)}>
        <span>{cta}</span>
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  );
}
