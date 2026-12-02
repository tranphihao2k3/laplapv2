import { ArrowRight, Camera, Keyboard, Monitor, Volume2 } from "lucide-react";
import Link from "next/link";
import { ToolsAndBatteryCommands } from "@/components/test-laptop/tools-and-battery-commands";
import { cn } from "@/lib/utils";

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

export default function TestLaptopOverviewPage() {
  return (
    <div className="container mx-auto max-w-6xl px-4 py-6 sm:py-8">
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
      </div>
    </div>
  );
}
