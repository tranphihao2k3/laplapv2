import type { Metadata } from "next";
import { ArrowRight, Camera, Keyboard, Monitor, Volume2, HelpCircle } from "lucide-react";
import Link from "next/link";
import { ToolsAndBatteryCommands } from "@/components/test-laptop/tools-and-battery-commands";
import { env } from "@/lib/env";
import { cn } from "@/lib/utils";

const BASE_URL = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

export const metadata: Metadata = {
  title: "Test Laptop Online Miễn Phí — Kiểm Tra Phím, Màn Hình, Loa, Mic, Pin",
  description:
    "Công cụ test laptop online miễn phí chạy trực tiếp trên trình duyệt: kiểm tra bàn phím liệt, điểm chết màn hình, loa trái phải, webcam micro và lệnh xem độ chai pin Windows.",
  keywords: [
    "test laptop online",
    "kiểm tra laptop cũ",
    "test bàn phím laptop online",
    "test màn hình điểm chết",
    "test loa laptop trái phải",
    "test camera mic online",
    "kiểm tra độ chai pin laptop",
    "cách test laptop cũ trước khi mua",
  ],
  alternates: { canonical: `${BASE_URL}/test-laptop` },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    url: `${BASE_URL}/test-laptop`,
    title: "Test Laptop Online Miễn Phí — Kiểm Tra Bàn Phím, Màn Hình, Loa, Mic",
    description:
      "Bộ công cụ kiểm tra laptop toàn diện trực tuyến: test phím, màn hình hở sáng/điểm chết, loa L/R, webcam & micro nhanh chóng không cần cài đặt.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Test Laptop Online Miễn Phí — Kiểm Tra Phím, Màn Hình, Loa, Mic",
    description:
      "Kiểm tra nhanh tình trạng laptop cũ/mới ngay trên trình duyệt: bàn phím, màn hình, loa, webcam, micro và pin.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

const BASIC_TESTS = [
  {
    href: "/test-laptop/keyboard",
    icon: Keyboard,
    title: "Test Bàn phím",
    body: "Kiểm tra từng phím bấm, phát hiện phím chết hoặc kẹt phím.",
    bg: "bg-pink-100",
    iconColor: "text-pink-600",
  },
  {
    href: "/test-laptop/speakers",
    icon: Volume2,
    title: "Test Loa",
    body: "Phát âm thanh test kênh trái / phải (L/R) và kiểm tra độ rè loa.",
    bg: "bg-emerald-100",
    iconColor: "text-emerald-600",
  },
  {
    href: "/test-laptop/camera-mic",
    icon: Camera,
    title: "Test Camera & Mic",
    body: "Xem trực tiếp webcam và ghi âm kiểm tra micro.",
    bg: "bg-amber-100",
    iconColor: "text-amber-600",
  },
  {
    href: "/test-laptop/display",
    icon: Monitor,
    title: "Test Màn hình",
    body: "Kiểm tra điểm chết (dead pixel), hở sáng, màu sắc & độ chuyển màu.",
    bg: "bg-violet-100",
    iconColor: "text-violet-600",
  },
];

const TEST_FAQS = [
  {
    q: "Công cụ test laptop online có cần cài phần mềm không?",
    a: "Không cần cài đặt. Các bài test bàn phím, màn hình (điểm chết, hở sáng), loa trái/phải và camera/micro đều chạy trực tiếp trên trình duyệt Chrome, Edge hoặc Safari.",
  },
  {
    q: "Làm sao kiểm tra độ chai pin laptop trên Windows?",
    a: "Mở Command Prompt (CMD) hoặc PowerShell và chạy lệnh powercfg /batteryreport, sau đó mở file battery-report.html để so sánh Design Capacity và Full Charge Capacity.",
  },
  {
    q: "Khi mua laptop cũ cần kiểm tra những bộ phận nào trước?",
    a: "Bạn nên test lần lượt: màn hình (điểm chết, ám màu, hở sáng), toàn bộ phím bấm (tắt Unikey/bộ gõ tiếng Việt trước khi test), loa trái/phải, webcam & micro, độ chai pin và nhiệt độ khi tải nặng.",
  },
];

export default function TestLaptopOverviewPage() {
  const webAppJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Công cụ Test Laptop Online",
    url: `${BASE_URL}/test-laptop`,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Windows, macOS, Linux",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "VND",
    },
    description:
      "Bộ công cụ kiểm tra laptop trực tuyến miễn phí: test bàn phím, test màn hình điểm chết, test loa trái phải, test camera & micro.",
  };

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: TEST_FAQS.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Trang chủ", item: `${BASE_URL}/` },
      { "@type": "ListItem", position: 2, name: "Test Laptop Online", item: `${BASE_URL}/test-laptop` },
    ],
  };

  return (
    <div className="container mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <div className="space-y-5 sm:space-y-6">
        {/* Kiểm tra chức năng cơ bản trên trình duyệt */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-zinc-900 sm:text-lg">
                Kiểm tra chức năng cơ bản
              </h2>
              <p className="text-xs text-muted-foreground">
                Phím · Loa · Mic · Camera · Màn hình — chạy trực tiếp trên trình duyệt
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {BASIC_TESTS.map((tool) => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.href}
                  href={tool.href}
                  className="group flex items-start gap-3 rounded-xl border border-zinc-200 bg-white p-4 transition-all hover:border-zinc-400 hover:bg-zinc-50/70 hover:shadow-sm"
                >
                  <span
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                      tool.bg,
                    )}
                  >
                    <Icon className={cn("h-5 w-5", tool.iconColor)} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-zinc-900">{tool.title}</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {tool.body}
                    </p>
                  </div>
                  <ArrowRight className="mt-2 h-4 w-4 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-700" />
                </Link>
              );
            })}
          </div>
        </section>

        {/* Tải FurMark, BatteryMon & câu lệnh báo cáo pin */}
        <ToolsAndBatteryCommands />

        {/* Câu hỏi thường gặp (hữu ích cho người dùng + hỗ trợ SEO FAQPage) */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <HelpCircle className="h-4.5 w-4.5 text-sky-600" />
            <h2 className="text-base font-semibold text-zinc-900 sm:text-lg">
              Hướng dẫn &amp; Câu hỏi thường gặp khi test laptop
            </h2>
          </div>
          <div className="divide-y divide-zinc-100">
            {TEST_FAQS.map((item) => (
              <div key={item.q} className="py-3 first:pt-0 last:pb-0">
                <h3 className="text-sm font-semibold text-zinc-900">{item.q}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
