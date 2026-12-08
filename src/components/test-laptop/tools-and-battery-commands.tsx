"use client";

import { useState } from "react";
import { BatteryCharging, Check, Copy, Download, ExternalLink, Flame, PackageCheck, Terminal, Wrench } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

const BATTERY_COMMANDS = [
  {
    id: "battery-report",
    label: "Xuất báo cáo pin chi tiết (CMD / PowerShell)",
    command: "powercfg /batteryreport",
    hint: "Chạy trong CMD/PowerShell để tạo file battery-report.html kiểm tra Design Capacity vs Full Charge Capacity.",
  },
  {
    id: "battery-report-open",
    label: "Xuất & mở ngay báo cáo pin (CMD)",
    command: 'powercfg /batteryreport /output "%USERPROFILE%\\Desktop\\battery-report.html" && "%USERPROFILE%\\Desktop\\battery-report.html"',
    hint: "Tự lưu file báo cáo pin ra Desktop và mở thẳng bằng trình duyệt.",
  },
];

export function ToolsAndBatteryCommands() {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast.success("Đã sao chép câu lệnh!");
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      toast.error("Không sao chép được, hãy bôi đen và Ctrl+C.");
    }
  };

  return (
    <div className="space-y-5">
      {/* Tải phần mềm kiểm tra: FurMark & BatteryMon */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-zinc-900 sm:text-lg">
              Phần mềm kiểm tra nhanh
            </h2>
            <p className="text-xs text-muted-foreground">
              Tải nhanh FurMark (test GPU &amp; nhiệt độ) và BatteryMon (kiểm tra độ chai pin)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* FurMark */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50/40 p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
                <Flame className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-zinc-900">FurMark</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Stress test GPU, kiểm tra FPS ổn định và nhiệt độ tối đa khi chạy tải nặng.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm" className="gap-1.5">
                <a href="/api/v1/tools/download?toolId=furmark" download="furmark.zip">
                  <Download className="h-3.5 w-3.5" />
                  Tải FurMark
                </a>
              </Button>
              <Button asChild variant="outline" size="sm" className="gap-1.5">
                <a href="https://geeks3d.com/furmark/" target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                  Geeks3D
                </a>
              </Button>
            </div>
          </div>

          {/* BatteryMon */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50/40 p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                <BatteryCharging className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-zinc-900">BatteryMon</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Theo dõi điện áp, công suất sạc/xả và mức độ chai pin theo thời gian thực.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm" className="gap-1.5">
                <a href="https://www.passmark.com/ftp/batmon.exe" target="_blank" rel="noopener noreferrer">
                  <Download className="h-3.5 w-3.5" />
                  Tải BatteryMon
                </a>
              </Button>
              <Button asChild variant="outline" size="sm" className="gap-1.5">
                <a href="https://www.passmark.com/products/batmon/" target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                  PassMark
                </a>
              </Button>
            </div>
          </div>

          {/* LapLap Setup Win Trắng */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50/40 p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                <PackageCheck className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-zinc-900">Tool Setup Win Trắng</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Tự cài 7 phần mềm cơ bản (UniKey, LibreOffice, Chrome, VLC, WinRAR, Foxit, UltraViewer), chỉnh giờ &amp; icon Desktop.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm" className="gap-1.5">
                <a href="/scripts/laplap-setup.zip" download="laplap-setup.zip">
                  <Download className="h-3.5 w-3.5" />
                  Tải Tool Setup (.zip)
                </a>
              </Button>
            </div>
          </div>

          {/* TOOL CỦA HÀO */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50/40 p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-600">
                <Wrench className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-zinc-900">Tool của Hào</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Công cụ tiện ích kiểm tra và hỗ trợ cài đặt nhanh trên Windows (.exe, ~4.2 MB).
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm" className="gap-1.5">
                <a href="/scripts/tool-cua-hao.exe" download="TOOL CỦA HÀO.exe">
                  <Download className="h-3.5 w-3.5" />
                  Tải Tool (.exe)
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Câu lệnh báo cáo pin Windows */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-white">
            <Terminal className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-zinc-900 sm:text-lg">
              Câu lệnh kiểm tra &amp; báo cáo pin (Windows)
            </h2>
            <p className="text-xs text-muted-foreground">
              Nhấn <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono">Win + R</code> gõ{" "}
              <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono">cmd</code> rồi dán câu lệnh bên dưới
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {BATTERY_COMMANDS.map((item) => {
            const isCopied = copiedId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3.5"
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-800">{item.label}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleCopy(item.id, item.command)}
                    className="h-7 gap-1 px-2.5 text-xs"
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Đã copy
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy lệnh
                      </>
                    )}
                  </Button>
                </div>
                <pre className="overflow-x-auto rounded-lg bg-zinc-900 px-3 py-2 font-mono text-xs text-emerald-300">
                  <code>{item.command}</code>
                </pre>
                <p className="mt-1.5 text-xs text-muted-foreground">{item.hint}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
