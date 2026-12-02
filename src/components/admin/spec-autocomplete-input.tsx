"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { findBestSpecMatches } from "@/lib/products/spec-suggestions";
import { cn } from "@/lib/utils";

type SpecAutocompleteInputProps = {
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  placeholder?: string;
  className?: string;
};

/**
 * Ô nhập thông số kỹ thuật có gợi ý thông minh:
 * - Hiện phần chữ mờ (ghost text) nối tiếp khi khớp tiền tố + danh sách gợi ý khi gõ.
 * - Nhấn `Tab` để tự điền nhanh gợi ý đang chọn; `ArrowUp`/`ArrowDown` để đổi gợi ý; `Esc` để ẩn.
 */
export function SpecAutocompleteInput({
  value,
  onChange,
  suggestions,
  placeholder,
  className,
}: SpecAutocompleteInputProps) {
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  const { best, isPrefix, matches } = useMemo(
    () => findBestSpecMatches(value, suggestions, 6),
    [value, suggestions],
  );

  const safeIdx = matches.length > 0 ? Math.min(activeIdx, matches.length - 1) : 0;
  const activeSuggestion = matches[safeIdx] ?? best;
  const showSuggestions = focused && !dismissed && value.trim().length > 0 && matches.length > 0;
  const showGhost =
    showSuggestions &&
    isPrefix &&
    safeIdx === 0 &&
    activeSuggestion !== null &&
    activeSuggestion.toLowerCase().startsWith(value.toLowerCase());

  const acceptSuggestion = (text: string) => {
    onChange(text);
    setDismissed(true);
    setActiveIdx(0);
  };

  return (
    <div className="relative">
      <div className="relative flex items-center">
        {showGhost && activeSuggestion ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre px-3 text-sm"
          >
            <span className="invisible">{value}</span>
            <span className="truncate text-muted-foreground/45">
              {activeSuggestion.slice(value.length)}
            </span>
          </div>
        ) : null}

        <Input
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setDismissed(false);
            setActiveIdx(0);
          }}
          onFocus={() => {
            setFocused(true);
            setDismissed(false);
          }}
          onBlur={() => {
            // Delay nhẹ để click vào item trong dropdown vẫn kịp chạy onMouseDown/onClick
            setTimeout(() => setFocused(false), 120);
          }}
          onKeyDown={(e) => {
            if (!showSuggestions || !activeSuggestion) return;

            if (e.key === "Tab") {
              e.preventDefault();
              acceptSuggestion(activeSuggestion);
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIdx((prev) => (prev + 1) % matches.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIdx((prev) => (prev - 1 + matches.length) % matches.length);
            } else if (e.key === "Escape") {
              e.preventDefault();
              setDismissed(true);
            }
          }}
          placeholder={placeholder}
          className={cn(showSuggestions ? "pr-14" : "", className)}
        />

        {showSuggestions && activeSuggestion ? (
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => {
              e.preventDefault();
              acceptSuggestion(activeSuggestion);
            }}
            className="absolute right-2 rounded border bg-muted/90 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            title="Nhấn Tab để tự điền"
          >
            Tab ↹
          </button>
        ) : null}
      </div>

      {showSuggestions ? (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-48 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
          {matches.map((item, idx) => {
            const isActive = idx === safeIdx;
            return (
              <button
                key={item}
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => {
                  e.preventDefault();
                  acceptSuggestion(item);
                }}
                onMouseEnter={() => setActiveIdx(idx)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left text-xs transition-colors",
                  isActive ? "bg-accent text-accent-foreground" : "hover:bg-accent/60",
                )}
              >
                <span className="truncate">{item}</span>
                {isActive ? (
                  <span className="shrink-0 rounded border bg-background/80 px-1 py-0.5 text-[10px] text-muted-foreground">
                    Tab
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
