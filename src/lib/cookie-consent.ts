"use client";

import { useSyncExternalStore } from "react";

/**
 * Quản lý sự đồng ý cookie của khách (client-side).
 * - "necessary": luôn bật (giỏ hàng, đăng nhập, bảo mật).
 * - "analytics": thống kê lượt xem / Google Analytics.
 * - "marketing": Facebook Pixel / quảng cáo.
 *
 * Lưu vào cookie `cookie_consent` (1 năm) để server cũng đọc được nếu cần.
 */
export type ConsentCategory = "analytics" | "marketing";

export type CookieConsent = {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  /** Phiên bản chính sách — tăng khi đổi danh mục để hỏi lại khách */
  v: number;
  ts: number;
};

export const CONSENT_COOKIE = "cookie_consent";
export const CONSENT_VERSION = 1;
const OPEN_EVENT = "cookie-consent:open";
const CHANGE_EVENT = "cookie-consent:change";

function readCookie(): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${CONSENT_COOKIE}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

let cachedRaw: string | null | undefined;
let cachedValue: CookieConsent | null = null;

export function getConsent(): CookieConsent | null {
  const raw = readCookie();
  if (raw === cachedRaw) return cachedValue;
  cachedRaw = raw;
  try {
    const parsed = raw ? (JSON.parse(raw) as CookieConsent) : null;
    cachedValue = parsed && parsed.v === CONSENT_VERSION ? parsed : null;
  } catch {
    cachedValue = null;
  }
  return cachedValue;
}

export function saveConsent(choice: { analytics: boolean; marketing: boolean }) {
  const value: CookieConsent = {
    necessary: true,
    analytics: choice.analytics,
    marketing: choice.marketing,
    v: CONSENT_VERSION,
    ts: Date.now(),
  };
  const secure = typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify(value))}; Max-Age=${60 * 60 * 24 * 365}; Path=/; SameSite=Lax${secure}`;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Mở lại hộp cài đặt cookie (dùng cho link "Cài đặt cookie" ở footer / trang chính sách). */
export function openCookieSettings() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onOpenCookieSettings(cb: () => void) {
  window.addEventListener(OPEN_EVENT, cb);
  return () => window.removeEventListener(OPEN_EVENT, cb);
}

function subscribe(cb: () => void) {
  window.addEventListener(CHANGE_EVENT, cb);
  return () => window.removeEventListener(CHANGE_EVENT, cb);
}

/**
 * Hook trả về consent hiện tại.
 * - `undefined`: đang SSR / chưa hydrate (chưa biết) → KHÔNG chạy tracking.
 * - `null`: khách chưa chọn → hiện banner, KHÔNG chạy tracking.
 */
export function useCookieConsent(): CookieConsent | null | undefined {
  return useSyncExternalStore(subscribe, getConsent, () => undefined);
}

export function useHasConsent(category: ConsentCategory): boolean {
  const c = useCookieConsent();
  return Boolean(c?.[category]);
}
