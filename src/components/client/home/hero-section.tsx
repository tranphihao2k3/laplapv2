"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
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
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useHomeFilters, type PublicProduct } from "./use-home-data";
import { cn, formatCurrency } from "@/lib/utils";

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
  ].filter((x): x is string => Boolean(x)).slice(0, 3);
}

type SmartSlide = {
  id: string;
  tag: string;
  title: string;
  accentLine: string;
  subtitle: string;
  specs: string[];
  cta: string;
  href: string;
  installmentHref: string;
  giftText: string;
  gradient: string;
  product?: PublicProduct;
};

function buildSlideForProduct(p: PublicProduct, index: number): SmartSlide {
  const seg = detectSegment(p);
  const specs = extractQuickSpecs(p.specs);
  const installmentHref = p.price > 0 ? `/tra-gop?price=${p.price}` : "/tra-gop";

  if (seg === "macbook") {
    return {
      id: `slide-${p.id}`,
      tag: "MACBOOK · MỎNG NHẸ CAO CẤP",
      title: p.name,
      accentLine: "Thiết kế sang trọng, pin bền cả ngày",
      subtitle:
        "Ngoại hình tuyển chọn đẹp 99%, màn hình sắc nét, bao test 7 ngày đổi trả & hỗ trợ cài đặt trọn đời.",
      specs,
      cta: "Xem chi tiết máy",
      href: `/products/${p.slug}`,
      installmentHref,
      giftText: "Tặng combo phụ kiện 400K+",
      gradient: "from-[#0b4f8a] via-[#1565c0] to-[#0284c7]",
      product: p,
    };
  }

  if (seg === "gaming") {
    return {
      id: `slide-${p.id}`,
      tag: "GAMING · ĐỒ HỌA HIỆU NĂNG CAO",
      title: p.name,
      accentLine: "Chiến game mượt, render chuẩn xác",
      subtitle:
        "Tản nhiệt mát mẻ, hỗ trợ nâng cấp RAM/SSD lấy liền tại cửa hàng, bảo hành điện tử minh bạch.",
      specs,
      cta: "Xem cấu hình chi tiết",
      href: `/products/${p.slug}`,
      installmentHref,
      giftText: "Trả góp 0% · Duyệt 15 phút",
      gradient: "from-[#1e3a8a] via-[#1d4ed8] to-[#0ea5e9]",
      product: p,
    };
  }

  return {
    id: `slide-${p.id}`,
    tag: index === 0 ? "MÁY MỚI VỀ · TUYỂN CHỌN" : "VĂN PHÒNG · SINH VIÊN GIÁ TỐT",
    title: p.name,
    accentLine: "Bền bỉ, mượt mà cho học tập & công việc",
    subtitle:
      "Kiểm tra 15 bước trước khi lên kệ, cài sẵn Windows & Office miễn phí, bao test 7 ngày an tâm.",
    specs,
    cta: "Xem máy này ngay",
    href: `/products/${p.slug}`,
    installmentHref,
    giftText: "Bao test 7 ngày miễn phí",
    gradient: index % 2 === 0 ? "from-[#0b4f8a] via-[#0284c7] to-[#38bdf8]" : "from-[#0f766e] via-[#0d9488] to-[#2dd4bf]",
    product: p,
  };
}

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
    mapped.push({
      label: "Linh kiện PC",
      href: "/products?kind=pc_component",
      icon: Cpu,
      accent: "text-sky-700 bg-sky-50",
    });
    return mapped;
  }, [filtersData]);

  // Tự động chọn tối đa 3 máy đại diện cho 3 phân khúc khác nhau (Mới nhất, Gaming, MacBook/Văn phòng)
  const slides = useMemo<SmartSlide[]>(() => {
    const withImages = (initialProducts ?? []).filter((p) => Boolean(p.image));
    if (withImages.length === 0) {
      return [
        {
          id: "fallback",
          tag: "LAPLAP CẦN THƠ · TUYỂN CHỌN",
          title: "Laptop chuẩn chất,",
          accentLine: "Hiệu năng vượt tầm giá",
          subtitle:
            "Kiểm tra 15 bước trước khi lên kệ, bao test 7 ngày đổi trả và bảo hành tận tâm tại Cần Thơ.",
          specs: ["Bao test 7 ngày", "Trả góp 0%", "Cài đặt trọn đời"],
          cta: "Khám phá laptop ngay",
          href: "/products?kind=laptop",
          installmentHref: "/tra-gop",
          giftText: "Tặng combo phụ kiện 400K+",
          gradient: "from-[#0b4f8a] via-[#0284c7] to-[#38bdf8]",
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

    // 1. Máy mới nhất vừa lên kệ
    add(withImages[0]);
    // 2. Một mẫu Gaming / RTX nổi bật
    add(withImages.find((p) => !usedIds.has(p.id) && detectSegment(p) === "gaming"));
    // 3. Một mẫu MacBook hoặc Văn phòng / Mỏng nhẹ
    add(
      withImages.find((p) => !usedIds.has(p.id) && detectSegment(p) === "macbook") ??
        withImages.find((p) => !usedIds.has(p.id) && detectSegment(p) === "office"),
    );
    // Bù đủ 3 slide nếu còn máy khác
    for (const p of withImages) {
      if (picked.length >= 3) break;
      add(p);
    }

    return picked.map((p, idx) => buildSlideForProduct(p, idx));
  }, [initialProducts]);

  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    const id = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(id);
  }, [slides.length, paused]);

  const current = slides[activeSlide % slides.length] ?? slides[0];

  const handlePrev = () => setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length);
  const handleNext = () => setActiveSlide((prev) => (prev + 1) % slides.length);

  return (
    <section className="w-full border-b border-slate-200/70 bg-gradient-to-b from-[#eef5fc] to-[#f6f9fd] pb-5 pt-3 dark:border-border dark:bg-muted/20">
      <div className="container">
        {/* Top subtle store strip */}
        <div className="mb-2.5 flex items-center justify-between text-xs text-slate-600 dark:text-muted-foreground">
          <div className="inline-flex items-center gap-1.5 font-medium">
            <MapPin className="h-3.5 w-3.5 text-sky-600" />
            <span>LapLap Laptop · Cần Thơ</span>
          </div>
          <Link
            href="/contact"
            className="inline-flex items-center gap-1 font-semibold text-sky-700 transition-colors hover:text-sky-800"
          >
            <span>Đến cửa hàng xem máy</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Mobile category horizontal strip */}
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1 lg:hidden">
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

        {/* 3-Column Bento Grid */}
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[230px_1fr_264px]">
          {/* Col 1: Danh mục laptop sidebar (Desktop) */}
          <aside className="hidden flex-col rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] dark:border-border dark:bg-card lg:flex">
            <div className="mb-1.5 flex items-center justify-between px-2.5 pt-1">
              <span className="text-[13px] font-bold text-slate-800 dark:text-foreground">
                Danh mục laptop
              </span>
              <Sparkles className="h-3.5 w-3.5 text-sky-500" />
            </div>
            <nav className="flex flex-1 flex-col justify-between gap-0.5">
              {sidebarCategories.map((cat) => {
                const Icon = cat.icon;
                return (
                  <Link
                    key={cat.label}
                    href={cat.href}
                    className="group flex items-center justify-between rounded-xl px-2.5 py-2 text-[13px] font-medium text-slate-700 transition-all hover:bg-sky-50/80 hover:text-sky-700 dark:text-foreground dark:hover:bg-muted"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <span
                        className={cn(
                          "flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-105",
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

          {/* Col 2: Smart Glass Spotlight Hero Slider */}
          <div
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            className={cn(
              "group relative flex min-h-[285px] flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br p-5 text-white shadow-[0_16px_38px_-18px_rgba(2,132,199,0.55)] transition-all duration-500 sm:min-h-[346px] sm:p-6",
              current.gradient,
            )}
          >
            {/* Soft geometric accents */}
            <div className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-white/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 left-10 h-56 w-56 rounded-full bg-cyan-200/20 blur-3xl" />
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.07]"
              style={{
                backgroundImage:
                  "linear-gradient(rgba(255,255,255,0.85) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.85) 1px, transparent 1px)",
                backgroundSize: "36px 36px",
              }}
            />

            {/* Top Tag Row */}
            <div className="relative z-10 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-3 py-1 text-[10.5px] font-bold uppercase tracking-wider text-white backdrop-blur-md">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                {current.tag}
              </span>
              <span className="hidden rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-white/95 backdrop-blur-sm sm:inline">
                Ảnh thật tại cửa hàng
              </span>
            </div>

            {/* Center Content: Tailored Caption + Rounded Glass Product Card */}
            <div className="relative z-10 my-auto grid grid-cols-1 items-center gap-5 py-3 sm:grid-cols-[1.15fr_0.95fr]">
              <div className="space-y-2.5">
                <h1 className="line-clamp-2 text-xl font-extrabold leading-[1.2] tracking-tight text-white drop-shadow-xs sm:text-2xl lg:text-[27px]">
                  {current.title}
                </h1>
                <p className="text-sm font-bold text-amber-200 sm:text-[15px]">
                  {current.accentLine}
                </p>

                {/* Dynamic Spec Pills */}
                {current.specs.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {current.specs.map((sp) => (
                      <span
                        key={sp}
                        className="rounded-lg border border-white/25 bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm"
                      >
                        {sp}
                      </span>
                    ))}
                  </div>
                )}

                <p className="line-clamp-2 max-w-md text-xs leading-relaxed text-white/90 sm:text-[13px]">
                  {current.subtitle}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Link
                    href={current.href}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-sky-900 shadow-md transition-all hover:bg-sky-50 hover:shadow-lg sm:text-[13px]"
                  >
                    <span>{current.cta}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href={current.installmentHref}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/35 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 sm:text-[13px]"
                  >
                    <span>Trả góp 0%</span>
                  </Link>
                </div>
              </div>

              {/* Right Rounded Glass Product Spotlight Card */}
              <div className="hidden sm:block">
                {current.product ? (
                  <Link
                    href={`/products/${current.product.slug}`}
                    className="group/card block overflow-hidden rounded-2xl border border-white/35 bg-white/15 p-2 shadow-[0_20px_44px_-14px_rgba(8,47,73,0.55)] backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-white/60 hover:bg-white/20"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-white/90">
                      {current.product.image ? (
                        <Image
                          src={current.product.image}
                          alt={current.product.name}
                          fill
                          priority
                          sizes="(max-width: 1024px) 40vw, 280px"
                          className="object-cover transition-transform duration-500 group-hover/card:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-slate-400">
                          <Laptop className="h-12 w-12" />
                        </div>
                      )}
                      <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-200" />
                        Sẵn hàng
                      </span>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2 px-1">
                      <span className="truncate text-xs font-bold text-white">
                        {current.product.name}
                      </span>
                      <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 text-xs font-extrabold text-rose-600 shadow-2xs">
                        {current.product.price > 0
                          ? formatCurrency(current.product.price)
                          : "Liên hệ"}
                      </span>
                    </div>
                  </Link>
                ) : (
                  <div className="flex h-[200px] items-center justify-center rounded-2xl border border-white/25 bg-white/15 backdrop-blur-md">
                    <Laptop className="h-16 w-16 text-white/90" />
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Controls + Gift Pill */}
            <div className="relative z-10 flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    className={cn(
                      "h-1.5 rounded-full transition-all",
                      idx === activeSlide % slides.length
                        ? "w-7 bg-white"
                        : "w-2 bg-white/40 hover:bg-white/75",
                    )}
                  />
                ))}
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/95 px-3 py-1 text-[11px] font-bold text-sky-900 shadow-sm">
                <Gift className="h-3.5 w-3.5 text-emerald-600" />
                <span>{current.giftText}</span>
              </div>
            </div>

            {/* Prev / Next arrows */}
            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Banner trước"
                  className="absolute left-2.5 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/20 text-white opacity-0 backdrop-blur-md transition-all hover:bg-white/35 group-hover:opacity-100"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Banner tiếp theo"
                  className="absolute right-2.5 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/20 text-white opacity-0 backdrop-blur-md transition-all hover:bg-white/35 group-hover:opacity-100"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          {/* Col 3: 2 Bright Pastel-Tech Promo Cards */}
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-1">
            {/* Top Promo: Thu cũ đổi mới */}
            <Link
              href="/contact"
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-emerald-200/75 bg-gradient-to-br from-emerald-50 via-teal-50/80 to-cyan-50/70 p-4 shadow-[0_2px_8px_rgba(15,23,42,0.03)] transition-all hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md dark:border-emerald-900/50 dark:from-emerald-950/50 dark:to-teal-950/40"
            >
              <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-emerald-300/25 blur-xl" />
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 shadow-2xs">
                  <RefreshCw className="h-3 w-3" />
                  Đổi máy cùng LapLap
                </span>
                <h3 className="mt-2.5 text-[15px] font-extrabold tracking-tight text-emerald-950 dark:text-emerald-200">
                  Thu cũ đổi mới
                </h3>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-emerald-800/80 dark:text-emerald-300/80">
                  Định giá nhanh · Trợ giá lên đời cao
                </p>
              </div>
              <div className="mt-3 inline-flex w-fit items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-[11.5px] font-bold text-emerald-700 shadow-2xs transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                <span>Tư vấn lên đời</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </Link>

            {/* Bottom Promo: Sửa chữa & nâng cấp */}
            <Link
              href="/dich-vu-sua-chua"
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-sky-200/75 bg-gradient-to-br from-sky-50 via-blue-50/80 to-cyan-50/70 p-4 shadow-[0_2px_8px_rgba(15,23,42,0.03)] transition-all hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md dark:border-sky-900/50 dark:from-sky-950/50 dark:to-blue-950/40"
            >
              <div className="pointer-events-none absolute -bottom-6 -right-6 h-24 w-24 rounded-full bg-sky-300/25 blur-xl" />
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-semibold text-sky-700 shadow-2xs">
                  <Wrench className="h-3 w-3" />
                  Kỹ thuật tại cửa hàng
                </span>
                <h3 className="mt-2.5 text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-sky-100">
                  Sửa chữa &amp; nâng cấp
                </h3>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-600 dark:text-sky-200/80">
                  Nâng RAM · SSD · Vệ sinh lấy liền
                </p>
              </div>
              <div className="mt-3 inline-flex w-fit items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-[11.5px] font-bold text-sky-700 shadow-2xs transition-colors group-hover:bg-sky-600 group-hover:text-white">
                <span>Xem dịch vụ</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </Link>
          </div>
        </div>

        {/* Bottom 3-Item Quick Utility Bar */}
        <div className="mt-3.5 grid grid-cols-1 divide-y divide-slate-200/75 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_8px_rgba(15,23,42,0.03)] dark:divide-border dark:border-border dark:bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {[
            {
              href: "/tra-gop",
              icon: CreditCard,
              label: "Hỗ trợ trả góp 0%",
              sub: "Thẻ tín dụng & CCCD · Duyệt 15 phút",
              accent: "text-sky-600 bg-sky-50",
            },
            {
              href: "/tra-cuu-bao-hanh",
              icon: ShieldCheck,
              label: "Tra cứu bảo hành",
              sub: "Kiểm tra nhanh chỉ bằng SĐT",
              accent: "text-emerald-600 bg-emerald-50",
            },
            {
              href: "/test-laptop",
              icon: MonitorCheck,
              label: "Kiểm tra laptop",
              sub: "Test màn hình, phím, mic, camera",
              accent: "text-blue-600 bg-blue-50",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-center justify-center gap-3 px-4 py-3 transition-colors hover:bg-sky-50/50 dark:hover:bg-muted/50"
              >
                <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", item.accent)}>
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <div className="text-left">
                  <div className="flex items-center gap-1 text-[13px] font-semibold text-slate-800 group-hover:text-sky-700 dark:text-foreground">
                    <span>{item.label}</span>
                    <ChevronRight className="h-3.5 w-3.5 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-600" />
                  </div>
                  <p className="hidden text-[11px] text-slate-500 sm:block dark:text-muted-foreground">
                    {item.sub}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
