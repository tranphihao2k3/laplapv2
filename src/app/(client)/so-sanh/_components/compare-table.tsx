"use client";

import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";
import {
  X,
  Cpu,
  Monitor,
  BatteryCharging,
  Wifi,
  Sparkles,
  Trophy,
  ArrowUpRight,
  CreditCard,
} from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import type { ProductForCompare } from "@/lib/compare/types";
import type { CompareItem } from "@/stores/compare-store";
import { MAX_COMPARE } from "@/lib/compare/fetch-products";
import { ComparePicker } from "./compare-picker";

type Props = {
  products: ProductForCompare[];
  onlyDiff: boolean;
  onRemove: (id: string) => void;
  onPick?: (item: CompareItem) => void;
  selectedIds?: string[];
};

type SpecGroup = {
  title: string;
  icon: typeof Cpu;
  rows: { key: string; label: string; compareMode?: "higher" | "lower" }[];
};

const GROUPS: SpecGroup[] = [
  {
    title: "Hiệu năng & Cấu hình",
    icon: Cpu,
    rows: [
      { key: "cpu", label: "Vi xử lý (CPU)" },
      { key: "gpu", label: "Card đồ họa (GPU)" },
      { key: "ram", label: "Bộ nhớ RAM", compareMode: "higher" },
      { key: "storage", label: "Ổ cứng SSD", compareMode: "higher" },
    ],
  },
  {
    title: "Màn hình",
    icon: Monitor,
    rows: [
      { key: "display", label: "Kích thước & Tấm nền" },
      { key: "resolution", label: "Độ phân giải" },
      { key: "refreshHz", label: "Tần số quét", compareMode: "higher" },
    ],
  },
  {
    title: "Pin & Tính di động",
    icon: BatteryCharging,
    rows: [
      { key: "battery", label: "Dung lượng pin", compareMode: "higher" },
      { key: "batteryHealth", label: "Tình trạng pin", compareMode: "higher" },
      { key: "weight", label: "Trọng lượng", compareMode: "lower" },
    ],
  },
  {
    title: "Kết nối & Tiện ích",
    icon: Wifi,
    rows: [
      { key: "ports", label: "Cổng kết nối" },
      { key: "wireless", label: "Wi-Fi & Bluetooth" },
      { key: "os", label: "Hệ điều hành" },
      { key: "warranty", label: "Bảo hành" },
    ],
  },
];

const KEY_ALIASES: Record<string, string[]> = {
  cpu: ["cpu", "processor", "vi xử lý", "chip"],
  gpu: ["gpu", "vga", "graphics", "card_do_hoa", "card đồ họa", "card màn hình"],
  ram: ["ram", "memory", "bộ nhớ"],
  storage: ["storage", "ssd", "hdd", "o_cung", "hard_drive", "ổ cứng"],
  display: ["display", "screen", "man_hinh", "screen_size", "màn hình"],
  resolution: ["resolution", "do_phan_giai", "độ phân giải"],
  refreshHz: ["refresh_rate", "refresh_hz", "tan_so_quet", "tần số quét"],
  battery: ["battery", "pin", "battery_capacity"],
  batteryHealth: ["battery_health", "do_chai_pin"],
  weight: ["weight", "trong_luong", "trọng lượng"],
  ports: ["ports", "connectivity", "cong_ket_noi", "io", "cổng kết nối"],
  wireless: ["wireless", "wifi", "bluetooth", "ket_noi_khong_day"],
  os: ["os", "operating_system", "he_dieu_hanh", "hệ điều hành"],
  warranty: ["warranty", "bao_hanh", "bảo hành"],
};

function pickSpec(specs: Record<string, string> | undefined, key: string): string | null {
  if (!specs) return null;
  const aliases = KEY_ALIASES[key] ?? [key];
  for (const k of aliases) {
    const v = specs[k];
    if (typeof v === "string" && v.trim()) return v.trim();
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
  }
  const lowerKeys = Object.keys(specs);
  for (const alias of aliases) {
    const found = lowerKeys.find((k) => k.toLowerCase().trim() === alias.toLowerCase());
    if (found) {
      const v = specs[found as keyof typeof specs] as unknown;
      if (typeof v === "string" && v.trim()) return v.trim();
      if (typeof v === "number" && Number.isFinite(v)) return String(v);
    }
  }
  return null;
}

function collectExtraKeys(products: ProductForCompare[]): string[] {
  const known = new Set(Object.values(KEY_ALIASES).flat().map((k) => k.toLowerCase()));
  const extra = new Set<string>();
  for (const p of products) {
    for (const [k, v] of Object.entries(p.specs ?? {})) {
      if (!known.has(k.toLowerCase().trim()) && v != null && String(v).trim()) extra.add(k);
    }
  }
  return Array.from(extra).sort();
}

function hasDifference(values: (string | null)[]): boolean {
  const norm = values.map((v) => (v ?? "").trim().toLowerCase());
  return new Set(norm).size > 1;
}

/** Trích xuất giá trị số để làm nổi bật thông số vượt trội (RAM GB, SSD GB/TB, Hz, kg, Wh). */
function parseNumericMetric(raw: string | null, key: string): number | null {
  if (!raw) return null;
  const s = raw.toLowerCase().replace(/,/g, ".");
  if (key === "storage") {
    const tb = s.match(/(\d+(?:\.\d+)?)\s*tb/);
    if (tb) return parseFloat(tb[1]) * 1024;
    const gb = s.match(/(\d+(?:\.\d+)?)\s*gb/);
    if (gb) return parseFloat(gb[1]);
  }
  const m = s.match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : null;
}

function findWinnerIndices(
  values: (string | null)[],
  key: string,
  mode?: "higher" | "lower",
): Set<number> {
  if (!mode || values.length < 2) return new Set();
  const nums = values.map((v) => parseNumericMetric(v, key));
  const valid = nums.filter((n): n is number => n !== null && n > 0);
  if (valid.length < 2) return new Set();
  const best = mode === "higher" ? Math.max(...valid) : Math.min(...valid);
  const worst = mode === "higher" ? Math.min(...valid) : Math.max(...valid);
  if (best === worst) return new Set();
  const winners = new Set<number>();
  nums.forEach((n, idx) => {
    if (n === best) winners.add(idx);
  });
  return winners;
}

export function CompareTable({ products, onlyDiff, onRemove, onPick, selectedIds = [] }: Props) {
  const showAddSlot = Boolean(onPick && products.length < MAX_COMPARE);
  const colCount = products.length + (showAddSlot ? 1 : 0);

  const colTemplate = {
    gridTemplateColumns: `minmax(150px, 200px) repeat(${colCount}, minmax(200px, 1fr))`,
  };

  // Tìm máy có giá tốt nhất (trong số máy có giá > 0)
  const priced = products.filter((p) => p.price > 0);
  const lowestPrice = priced.length >= 2 ? Math.min(...priced.map((p) => p.price)) : null;

  const extraKeys = collectExtraKeys(products);

  const rows: {
    id: string;
    label: string;
    group: string;
    groupIcon: typeof Cpu;
    compareMode?: "higher" | "lower";
    values: (string | null)[];
  }[] = [];

  for (const group of GROUPS) {
    for (const r of group.rows) {
      rows.push({
        id: r.key,
        label: r.label,
        group: group.title,
        groupIcon: group.icon,
        compareMode: r.compareMode,
        values: products.map((p) => pickSpec(p.specs as Record<string, string>, r.key)),
      });
    }
  }
  for (const key of extraKeys) {
    rows.push({
      id: `extra:${key}`,
      label: key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      group: "Thông số khác",
      groupIcon: Sparkles,
      values: products.map((p) => {
        const v = (p.specs as Record<string, unknown>)?.[key];
        if (typeof v === "string" && v.trim()) return v.trim();
        if (typeof v === "number" && Number.isFinite(v)) return String(v);
        return null;
      }),
    });
  }

  const visibleRows = rows.filter((r) => {
    const hasAny = r.values.some((v) => v && v.trim());
    if (!hasAny) return false;
    if (onlyDiff && products.length >= 2 && !hasDifference(r.values)) return false;
    return true;
  });

  const grouped: { title: string; icon: typeof Cpu; items: typeof visibleRows }[] = [];
  for (const row of visibleRows) {
    const last = grouped[grouped.length - 1];
    if (last && last.title === row.group) last.items.push(row);
    else grouped.push({ title: row.group, icon: row.groupIcon, items: [row] });
  }

  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200/85 bg-white shadow-[0_4px_24px_-12px_rgba(15,23,42,0.06)] dark:border-border dark:bg-card">
      <div className="overflow-x-auto">
        <div className="min-w-[680px]">
          {/* Product Header Columns */}
          <div className="grid border-b border-slate-200/80 bg-slate-50/70 dark:border-border dark:bg-muted/30" style={colTemplate}>
            <div className="sticky left-0 z-10 flex flex-col justify-between bg-slate-50/95 p-4 backdrop-blur dark:bg-muted/80">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Mẫu laptop
              </span>
              <p className="text-xs leading-relaxed text-slate-500">
                Các thông số vượt trội &amp; giá tốt nhất sẽ tự động được đánh dấu màu xanh.
              </p>
            </div>

            {products.map((p) => {
              const isBestPrice = lowestPrice !== null && p.price === lowestPrice;
              return (
                <div key={p.id} className="relative flex flex-col border-l border-slate-200/80 bg-white p-4 dark:border-border dark:bg-card">
                  <button
                    type="button"
                    onClick={() => onRemove(p.id)}
                    aria-label={`Bỏ ${p.name} khỏi so sánh`}
                    className="absolute right-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>

                  {/* Khung badge cố định chiều cao để ảnh, tên, giá và nút luôn thẳng hàng nhau */}
                  <div className="mb-2 flex min-h-[24px] items-center pr-8">
                    {isBestPrice && (
                      <span className="inline-flex w-fit items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                        <Trophy className="h-3 w-3" />
                        Giá tốt nhất
                      </span>
                    )}
                  </div>

                  <Link href={`/products/${p.slug}`} className="group block">
                    <div className="relative mx-auto mb-3 aspect-[4/3] w-full max-w-[190px] overflow-hidden rounded-xl bg-slate-50">
                      {p.image ? (
                        <Image
                          src={p.image}
                          alt={p.name}
                          fill
                          sizes="190px"
                          className="object-contain p-2 transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-slate-400">
                          Chưa có ảnh
                        </div>
                      )}
                    </div>
                    <p className="line-clamp-2 min-h-[38px] text-[13.5px] font-bold leading-snug text-slate-900 transition-colors group-hover:text-sky-700 dark:text-foreground">
                      {p.name}
                    </p>
                  </Link>

                  <div className="mt-auto pt-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-base font-extrabold text-rose-600">
                        {p.price > 0 ? formatCurrency(p.price) : "Liên hệ"}
                      </p>
                      <span
                        className={cn(
                          "rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
                          p.inStock
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500",
                        )}
                      >
                        {p.inStock ? "Còn hàng" : "Hết hàng"}
                      </span>
                    </div>

                    {/* Quick Actions */}
                    <div className="mt-3 grid grid-cols-2 gap-1.5">
                      <Link
                        href={`/products/${p.slug}`}
                        className="inline-flex h-8 items-center justify-center gap-1 rounded-xl bg-sky-600 text-[11.5px] font-semibold text-white transition-colors hover:bg-sky-700"
                      >
                        <span>Xem máy</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href={p.price > 0 ? `/tra-gop?price=${p.price}` : "/tra-gop"}
                        className="inline-flex h-8 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white text-[11.5px] font-semibold text-slate-700 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
                      >
                        <CreditCard className="h-3.5 w-3.5 text-sky-600" />
                        <span>Trả góp</span>
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}

            {showAddSlot && onPick && (
              <div className="flex items-center justify-center border-l border-slate-200/80 bg-slate-50/40 p-4 dark:border-border">
                <ComparePicker
                  selectedIds={selectedIds}
                  onPick={onPick}
                  className="h-full min-h-[210px] rounded-2xl border-sky-200/90 bg-white hover:border-sky-400 hover:bg-sky-50/50"
                />
              </div>
            )}
          </div>

          {/* Spec Comparison Rows */}
          {grouped.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {onlyDiff
                ? "Các sản phẩm đang so sánh có thông số giống nhau."
                : "Chưa có thông số chi tiết để hiển thị."}
            </div>
          ) : (
            grouped.map((group) => {
              const GroupIcon = group.icon;
              return (
                <Fragment key={group.title}>
                  <div className="flex items-center gap-2 border-y border-slate-200/80 bg-sky-50/60 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-sky-900 dark:border-border dark:bg-sky-950/30 dark:text-sky-200">
                    <GroupIcon className="h-3.5 w-3.5 text-sky-600" />
                    <span>{group.title}</span>
                  </div>

                  {group.items.map((row) => {
                    const diff = products.length >= 2 && hasDifference(row.values);
                    const winners = findWinnerIndices(row.values, row.id, row.compareMode);
                    return (
                      <div
                        key={row.id}
                        className={cn(
                          "grid border-b border-slate-100 text-sm transition-colors last:border-b-0 dark:border-border",
                          diff ? "bg-sky-50/25 hover:bg-sky-50/50" : "hover:bg-slate-50/70",
                        )}
                        style={colTemplate}
                      >
                        <div className="sticky left-0 z-10 flex items-center bg-white/95 px-4 py-3 text-xs font-semibold text-slate-600 backdrop-blur dark:bg-card">
                          <span>{row.label}</span>
                        </div>
                        {row.values.map((val, idx) => {
                          const isWinner = winners.has(idx);
                          return (
                            <div
                              key={`${row.id}-${idx}`}
                              className={cn(
                                "flex items-center border-l border-slate-100 px-4 py-3 text-[13px] leading-snug dark:border-border",
                                isWinner
                                  ? "bg-emerald-50/50 font-bold text-emerald-800 dark:bg-emerald-950/25 dark:text-emerald-300"
                                  : val
                                    ? "text-slate-800 dark:text-foreground"
                                    : "text-slate-300",
                              )}
                            >
                              <span>{val || "—"}</span>
                            </div>
                          );
                        })}
                        {showAddSlot && (
                          <div className="border-l border-slate-100 bg-slate-50/25 px-4 py-3 dark:border-border" />
                        )}
                      </div>
                    );
                  })}
                </Fragment>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
