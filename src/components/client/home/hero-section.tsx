"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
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
import { buildHeroSlide, type HomepageHeroSetting } from "@/lib/homepage-hero";
import { useHomeFilters, type PublicProduct } from "./use-home-data";
import { cn } from "@/lib/utils";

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

type PromoSlide = {
  id: string;
  tag: string;
  titleLine1: string;
  titleLine2: string;
  subtitle: string;
  cta: string;
  href: string;
  giftText: string;
  gradient: string;
  productImage?: string;
};

export function HeroSection({ initialProducts }: { initialProducts?: PublicProduct[] }) {
  const defaultSlide = useMemo(() => buildHeroSlide(), []);
  const heroQuery = useQuery<HomepageHeroSetting>({
    queryKey: ["homepage-hero"],
    queryFn: async () => {
      const res = await fetch("/api/public/homepage-hero");
      if (!res.ok) throw new Error("Không tải được hero banner");
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });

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

  const customHero = useMemo(
    () => (heroQuery.data ? buildHeroSlide(heroQuery.data) : defaultSlide),
    [heroQuery.data, defaultSlide],
  );

  const heroImages = useMemo(
    () => (initialProducts ?? []).map((p) => p.image).filter((img): img is string => Boolean(img)),
    [initialProducts],
  );

  const slides = useMemo<PromoSlide[]>(
    () => [
      {
        id: "flagship",
        tag: customHero.eyebrow || "LAPLAP CẦN THƠ · TUYỂN CHỌN",
        titleLine1: "Laptop chuẩn chất,",
        titleLine2: "Hiệu năng vượt tầm giá",
        subtitle:
          customHero.sub ||
          "Kiểm tra 15 bước trước khi lên kệ, bao test 7 ngày đổi trả và bảo hành tận tâm tại Cần Thơ.",
        cta: customHero.cta || "Khám phá laptop ngay",
        href: customHero.href || "/products?kind=laptop",
        giftText: "Tặng combo phụ kiện 400K+",
        gradient: "from-[#0b4f8a] via-[#0284c7] to-[#38bdf8]",
        productImage: heroImages[0],
      },
      {
        id: "gaming",
        tag: "GAMING · ĐỒ HỌA · KỸ THUẬT",
        titleLine1: "Chiến mượt mọi tựa game,",
        titleLine2: "Render nhanh chuẩn sắc",
        subtitle:
          "Đầy đủ các dòng RTX 3050 / 4050 / 4060 màn 144Hz, hỗ trợ nâng cấp RAM & SSD lấy liền.",
        cta: "Xem laptop hiệu năng cao",
        href: "/products?kind=laptop&sort=price_desc",
        giftText: "Trả góp 0% · Duyệt 15 phút",
        gradient: "from-[#1e3a8a] via-[#1d4ed8] to-[#0ea5e9]",
        productImage: heroImages[1] ?? heroImages[0],
      },
      {
        id: "student",
        tag: "SINH VIÊN · VĂN PHÒNG · MỎNG NHẸ",
        titleLine1: "Mỏng nhẹ tinh tế,",
        titleLine2: "Bền bỉ suốt ngày dài",
        subtitle:
          "Ngoại hình đẹp 99%, pin khỏe, tặng sẵn cài đặt Windows & phần mềm học tập miễn phí trọn đời.",
        cta: "Chọn máy giá tốt",
        href: "/products?kind=laptop&sort=price_asc",
        giftText: "Bao test 7 ngày miễn phí",
        gradient: "from-[#0f766e] via-[#0d9488] to-[#2dd4bf]",
        productImage: heroImages[2] ?? heroImages[0],
      },
    ],
    [customHero, heroImages],
  );

  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(id);
  }, [slides.length]);

  const current = slides[activeSlide] ?? slides[0];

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

          {/* Col 2: Bright Luminous Sapphire Hero Slider */}
          <div
            className={cn(
              "group relative flex min-h-[275px] flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br p-5 text-white shadow-[0_16px_38px_-18px_rgba(2,132,199,0.55)] transition-all duration-500 sm:min-h-[340px] sm:p-7",
              current.gradient,
            )}
          >
            {/* Clean luminous geometric accents */}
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
                Bảo hành uy tín · Cần Thơ
              </span>
            </div>

            {/* Center Content: Clean Modern Typography + Floating Laptop */}
            <div className="relative z-10 my-auto grid grid-cols-1 items-center gap-4 py-3 sm:grid-cols-[1.2fr_0.95fr]">
              <div className="space-y-3">
                <h1 className="text-2xl font-extrabold leading-[1.18] tracking-tight text-white drop-shadow-xs sm:text-3xl lg:text-[32px]">
                  <span className="block">{current.titleLine1}</span>
                  <span className="block text-amber-200">{current.titleLine2}</span>
                </h1>

                <p className="max-w-md text-xs leading-relaxed text-white/90 sm:text-[13.5px]">
                  {current.subtitle}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Link
                    href={current.href}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-sky-900 shadow-md transition-all hover:bg-sky-50 hover:shadow-lg sm:text-[13px]"
                  >
                    <span>{current.cta}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/tra-gop"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/35 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 sm:text-[13px]"
                  >
                    <span>Trả góp 0%</span>
                  </Link>
                </div>
              </div>

              {/* Right Floating Product Image */}
              <div className="relative hidden h-[198px] items-center justify-center sm:flex">
                <div className="absolute h-44 w-44 rounded-full bg-white/20 blur-2xl" />
                {current.productImage ? (
                  <div className="relative h-full w-full">
                    <Image
                      src={current.productImage}
                      alt={current.titleLine1}
                      fill
                      priority
                      sizes="(max-width: 1024px) 40vw, 320px"
                      className="object-contain drop-shadow-[0_18px_28px_rgba(8,47,73,0.45)] transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                ) : (
                  <div className="flex h-36 w-36 items-center justify-center rounded-3xl border border-white/25 bg-white/15 backdrop-blur-md">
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
                      idx === activeSlide ? "w-7 bg-white" : "w-2 bg-white/40 hover:bg-white/75",
                    )}
                  />
                ))}
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/95 px-3 py-1.5 text-[11px] font-bold text-sky-900 shadow-sm">
                <Gift className="h-3.5 w-3.5 text-emerald-600" />
                <span>{current.giftText}</span>
              </div>
            </div>

            {/* Prev / Next arrows */}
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
