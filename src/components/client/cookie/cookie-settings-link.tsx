"use client";

import { openCookieSettings } from "@/lib/cookie-consent";
import { cn } from "@/lib/utils";

export function CookieSettingsLink({ className, children }: { className?: string; children?: React.ReactNode }) {
  return (
    <button type="button" onClick={openCookieSettings} className={cn("hover:text-foreground", className)}>
      {children ?? "Cài đặt cookie"}
    </button>
  );
}
