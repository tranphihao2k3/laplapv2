"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Cookie, ShieldCheck, BarChart3, Megaphone, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  onOpenCookieSettings,
  saveConsent,
  useCookieConsent,
} from "@/lib/cookie-consent";

/**
 * Banner hỏi ý khách về cookie. Hiện khi khách chưa chọn,
 * hoặc khi bấm "Cài đặt cookie" ở footer / trang chính sách.
 */
export function CookieConsentBanner() {
  const consent = useCookieConsent();
  const [forceOpen, setForceOpen] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [analytics, setAnalytics] = useState(true);
  const [marketing, setMarketing] = useState(false);

  useEffect(
    () =>
      onOpenCookieSettings(() => {
        setAnalytics(consent?.analytics ?? true);
        setMarketing(consent?.marketing ?? false);
        setShowDetails(true);
        setForceOpen(true);
      }),
    [consent],
  );

  // undefined = chưa hydrate → không render để tránh nháy banner với khách đã chọn
  if (consent === undefined) return null;
  if (consent !== null && !forceOpen) return null;

  const finish = (choice: { analytics: boolean; marketing: boolean }) => {
    saveConsent(choice);
    setForceOpen(false);
    setShowDetails(false);
  };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cài đặt cookie"
      className="fixed inset-x-0 bottom-0 z-[60] p-3 sm:bottom-4 sm:left-4 sm:right-auto sm:max-w-md sm:p-0"
    >
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.35)] dark:border-border dark:bg-card sm:p-5">
        {forceOpen && (
          <button
            type="button"
            onClick={() => setForceOpen(false)}
            aria-label="Đóng"
            className="absolute right-3 top-3 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
            <Cookie className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-foreground">Website có sử dụng cookie</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-muted-foreground">
              Chúng tôi dùng cookie cần thiết để website hoạt động, và — nếu bạn đồng ý — cookie phân tích/quảng cáo để cải
              thiện trải nghiệm. Xem{" "}
              <Link href="/chinh-sach-bao-mat#cookie" className="font-semibold text-sky-700 underline underline-offset-2">
                chính sách bảo mật
              </Link>
              .
            </p>
          </div>
        </div>

        {showDetails && (
          <div className="mt-3 space-y-2">
            <ConsentRow
              icon={ShieldCheck}
              title="Cần thiết"
              desc="Giỏ hàng, đăng nhập, bảo mật"
              checked
              disabled
            />
            <ConsentRow
              icon={BarChart3}
              title="Phân tích"
              desc="Thống kê lượt xem, Google Analytics"
              checked={analytics}
              onChange={setAnalytics}
            />
            <ConsentRow
              icon={Megaphone}
              title="Quảng cáo"
              desc="Facebook Pixel, đo hiệu quả quảng cáo"
              checked={marketing}
              onChange={setMarketing}
            />
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {showDetails ? (
            <button
              type="button"
              onClick={() => finish({ analytics, marketing })}
              className="flex-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              Lưu lựa chọn
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowDetails(true)}
              className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-muted-foreground"
            >
              Tuỳ chỉnh
            </button>
          )}
          <button
            type="button"
            onClick={() => finish({ analytics: false, marketing: false })}
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-border dark:text-foreground"
          >
            Chỉ cần thiết
          </button>
          <button
            type="button"
            onClick={() => finish({ analytics: true, marketing: true })}
            className="flex-1 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-sky-700"
          >
            Đồng ý tất cả
          </button>
        </div>
      </div>
    </div>
  );
}

function ConsentRow({
  icon: Icon,
  title,
  desc,
  checked,
  disabled,
  onChange,
}: {
  icon: typeof Cookie;
  title: string;
  desc: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: (v: boolean) => void;
}) {
  return (
    <label
      className={cn(
        "flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 dark:border-border",
        disabled ? "bg-slate-50 dark:bg-muted/40" : "cursor-pointer hover:border-sky-300",
      )}
    >
      <Icon className="h-4 w-4 shrink-0 text-sky-600" />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-bold text-slate-800 dark:text-foreground">
          {title}
          {disabled && <span className="ml-1 font-normal text-slate-400">(luôn bật)</span>}
        </span>
        <span className="block text-[11px] text-slate-500 dark:text-muted-foreground">{desc}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={cn(
          "relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-60",
          checked ? "bg-sky-600" : "bg-slate-300",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform",
            checked ? "translate-x-[18px]" : "translate-x-0.5",
          )}
        />
      </button>
    </label>
  );
}
