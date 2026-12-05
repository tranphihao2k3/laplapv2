"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCrudList } from "@/lib/api/admin-crud";
import { httpGet } from "@/lib/api/http";
import type { Paginated } from "@/lib/api/response";
import { COMBO_GIFT_PRODUCTS } from "@/lib/products/combo-gifts";

export type GiftProductLite = {
  id: string;
  name: string;
  slug?: string;
  thumbnail_url: string | null;
  status?: string | null;
};

type Props = {
  /** id sản phẩm đang chỉnh sửa — sẽ bị loại khỏi kết quả search để tránh tự tặng chính nó */
  excludeProductId?: string;
  /** danh sách quà đã chọn (đầy đủ object, không chỉ id — để hiển thị chip có ảnh + tên) */
  value: GiftProductLite[];
  onChange: (next: GiftProductLite[]) => void;
  /** quà nhập thêm (free text), ngoài combo */
  extraValue?: string;
  onExtraChange?: (next: string) => void;
};

export const GIFT_COMBOS = [
  {
    id: "full",
    label: COMBO_GIFT_PRODUCTS.map((g) => g.name).join(" + "),
    items: COMBO_GIFT_PRODUCTS.map((g) => g.name),
  },
  {
    id: "basic",
    label: "Chuột + Lót chuột + Túi chống sốc",
    items: ["Chuột", "Lót chuột", "Túi chống sốc"],
  },
] as const;

export type GiftComboId = (typeof GIFT_COMBOS)[number]["id"];

function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function scoreMatch(productName: string, keyword: string): number {
  const n = normalize(productName);
  const k = normalize(keyword);
  if (!n || !k) return 0;
  if (n === k) return 100;
  if (n.startsWith(k)) return 90;
  if (n.includes(k)) return 70;
  const parts = k.split(" ").filter(Boolean);
  if (parts.length > 1 && parts.every((p) => n.includes(p))) return 60;
  return 0;
}

async function fetchGiftProduct(keyword: string): Promise<GiftProductLite | null> {
  const data = await httpGet<Paginated<GiftProductLite>>("/v1/products", {
    search: keyword,
    page: 1,
    pageSize: 20,
  });
  let best: GiftProductLite | null = null;
  let bestScore = 0;
  for (const p of data.items ?? []) {
    const s = scoreMatch(p.name, keyword);
    if (s > bestScore) {
      bestScore = s;
      best = p;
    }
  }
  return bestScore >= 60 ? best : null;
}

/**
 * Cache cấp module: mỗi từ khoá quà chỉ gọi API 1 lần cho cả phiên admin.
 * Combo quà không cần check kho → resolve sẵn từ trước, click là chọn ngay.
 */
const giftPromiseCache = new Map<string, Promise<GiftProductLite | null>>();
const giftValueCache = new Map<string, GiftProductLite | null>();

function resolveGift(keyword: string): Promise<GiftProductLite | null> {
  const key = normalize(keyword);
  let p = giftPromiseCache.get(key);
  if (!p) {
    p = fetchGiftProduct(keyword)
      .then((hit) => {
        giftValueCache.set(key, hit);
        return hit;
      })
      .catch((err) => {
        giftPromiseCache.delete(key);
        throw err;
      });
    giftPromiseCache.set(key, p);
  }
  return p;
}

/** Đọc đồng bộ nếu đã có trong cache; `undefined` = chưa resolve xong. */
function peekGift(keyword: string): GiftProductLite | null | undefined {
  return giftValueCache.get(normalize(keyword));
}

const ALL_COMBO_KEYWORDS = Array.from(new Set(GIFT_COMBOS.flatMap((c) => c.items as readonly string[])));

function prefetchComboGifts() {
  for (const kw of ALL_COMBO_KEYWORDS) void resolveGift(kw).catch(() => {});
}

/**
 * Combobox search + 2 combo sẵn cho quà tặng kèm.
 */
export function GiftProductPicker({
  excludeProductId,
  value,
  onChange,
  extraValue = "",
  onExtraChange,
}: Props) {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const [comboId, setComboId] = useState<GiftComboId | "">("");
  const [applying, setApplying] = useState(false);
  const [extraDraft, setExtraDraft] = useState(extraValue);
  const [addingExtra, setAddingExtra] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const comboIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setExtraDraft(extraValue);
  }, [extraValue]);

  // Resolve sẵn SP quà của các combo ngay khi mở form (song song, cache cả phiên)
  useEffect(() => {
    prefetchComboGifts();
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const shouldFetch = open;
  const { data, isFetching } = useCrudList<GiftProductLite>(
    "products",
    { search: debounced || undefined, page: 1, pageSize: 20 },
    shouldFetch,
  );

  const selectedIds = useMemo(() => new Set(value.map((v) => v.id)), [value]);

  const results = useMemo(() => {
    const items = (data?.items ?? []) as GiftProductLite[];
    return items.filter((p) => p.id !== excludeProductId && !selectedIds.has(p.id));
  }, [data, excludeProductId, selectedIds]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const addGift = (p: GiftProductLite) => {
    if (selectedIds.has(p.id) || p.id === excludeProductId) return;
    onChange([...value, p]);
    setQuery("");
  };

  const removeGift = (id: string) => {
    comboIdsRef.current.delete(id);
    onChange(value.filter((v) => v.id !== id));
  };

  const commitCombo = useCallback(
    (items: readonly string[], hits: Array<GiftProductLite | null>) => {
      const uniq = new Map<string, GiftProductLite>();
      const missing: string[] = [];
      hits.forEach((hit, i) => {
        if (hit && hit.id !== excludeProductId) uniq.set(hit.id, hit);
        else if (!hit) missing.push(items[i]);
      });
      comboIdsRef.current = new Set(uniq.keys());

      // Đổi combo: gỡ quà thuộc combo (theo tên), giữ quà chọn tay / nhập thêm
      const keepNonCombo = value.filter(
        (g) => !ALL_COMBO_KEYWORDS.some((kw) => scoreMatch(g.name, kw) >= 60),
      );
      onChange([...keepNonCombo, ...uniq.values()]);

      if (missing.length) {
        toast.warning(`Chưa có SP quà: ${missing.join(", ")}. Thêm tay bằng ô tìm bên dưới.`);
      }
    },
    [excludeProductId, onChange, value],
  );

  const applyCombo = useCallback(
    async (id: GiftComboId) => {
      const combo = GIFT_COMBOS.find((c) => c.id === id);
      if (!combo) return;
      setComboId(id);

      // Đường nhanh: đã có sẵn trong cache → chọn ngay, không chờ gì
      const cached = combo.items.map((kw) => peekGift(kw));
      if (cached.every((h) => h !== undefined)) {
        commitCombo(combo.items, cached as Array<GiftProductLite | null>);
        return;
      }

      // Chưa prefetch xong → đợi song song (không tuần tự như trước)
      setApplying(true);
      try {
        const hits = await Promise.all(combo.items.map((kw) => resolveGift(kw)));
        commitCombo(combo.items, hits);
      } catch {
        toast.error("Không áp dụng được combo quà tặng");
      } finally {
        setApplying(false);
      }
    },
    [commitCombo],
  );

  const addExtraGift = async () => {
    const text = extraDraft.trim();
    if (!text) return;
    setAddingExtra(true);
    try {
      // Cho phép nhập nhiều món cách nhau bởi + hoặc ,
      const parts = text
        .split(/[+|,]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const added: GiftProductLite[] = [];
      const missing: string[] = [];
      const next = [...value];
      const seen = new Set(next.map((g) => g.id));

      const hits = await Promise.all(parts.map((part) => resolveGift(part)));
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        const hit = hits[i] && hits[i]!.id !== excludeProductId ? hits[i] : null;
        if (hit && !seen.has(hit.id)) {
          next.push(hit);
          seen.add(hit.id);
          added.push(hit);
        } else if (!hit) {
          missing.push(part);
        }
      }

      onChange(next);
      onExtraChange?.(text);
      if (added.length) toast.success(`Đã thêm ${added.length} quà`);
      if (missing.length) {
        toast.warning(`Chưa khớp SP: ${missing.join(", ")}. Dùng ô tìm bên dưới.`);
      }
    } catch {
      toast.error("Không thêm được quà");
    } finally {
      setAddingExtra(false);
    }
  };

  return (
    <div ref={rootRef} className="space-y-3">
      {/* 2 combo sẵn */}
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Chọn 1 combo quà</Label>
        <div className="grid gap-2 sm:grid-cols-2">
          {GIFT_COMBOS.map((c) => {
            const active = comboId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => void applyCombo(c.id)}
                className={`rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ${
                  active
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "hover:bg-accent"
                }`}
              >
                <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {c.id === "full" ? "Combo 1" : "Combo 2"}
                </div>
                <div className="mt-0.5 font-medium leading-snug">{c.label}</div>
              </button>
            );
          })}
        </div>
        {applying && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Đang chọn quà...
          </p>
        )}
      </div>

      {/* Ô nhập thêm */}
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Thêm quà khác (ngoài combo)</Label>
        <div className="flex gap-2">
          <Input
            value={extraDraft}
            onChange={(e) => {
              setExtraDraft(e.target.value);
              onExtraChange?.(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void addExtraGift();
              }
            }}
            placeholder="VD: Sạc dự phòng + USB..."
            className="h-9"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 shrink-0"
            disabled={addingExtra || !extraDraft.trim()}
            onClick={() => void addExtraGift()}
          >
            {addingExtra ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Thêm
          </Button>
        </div>
      </div>

      {/* Chip đã chọn */}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2 rounded-md border border-dashed p-2">
          {value.map((g) => (
            <Badge key={g.id} variant="secondary" className="flex items-center gap-1.5 py-1 pl-1 pr-1.5">
              {g.thumbnail_url ? (
                <Image
                  src={g.thumbnail_url}
                  alt=""
                  width={20}
                  height={20}
                  className="h-5 w-5 rounded object-cover"
                />
              ) : (
                <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-muted text-[9px] text-muted-foreground">
                  ?
                </span>
              )}
              <span className="max-w-[180px] truncate text-xs">{g.name}</span>
              <button
                type="button"
                onClick={() => removeGift(g.id)}
                className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded hover:bg-destructive/20 hover:text-destructive"
                aria-label={`Gỡ ${g.name}`}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      {/* Ô search multi */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setOpen(true)}
          placeholder="Tìm thêm sản phẩm quà (chọn nhiều)..."
          className="pl-8"
        />
        {isFetching && (
          <Loader2 className="absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        )}

        {open && (
          <div className="absolute z-50 mt-1 max-h-72 w-full overflow-y-auto rounded-md border bg-popover shadow-md">
            {isFetching && results.length === 0 ? (
              <div className="px-3 py-2 text-xs text-muted-foreground">Đang tìm...</div>
            ) : results.length === 0 ? (
              <div className="px-3 py-2 text-xs text-muted-foreground">
                {debounced ? `Không tìm thấy sản phẩm khớp "${debounced}"` : "Gõ tên sản phẩm để tìm"}
              </div>
            ) : (
              <ul className="py-1">
                {results.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => addGift(p)}
                      className="flex w-full items-center gap-2 px-2 py-1.5 text-left text-sm hover:bg-accent"
                    >
                      {p.thumbnail_url ? (
                        <Image
                          src={p.thumbnail_url}
                          alt=""
                          width={28}
                          height={28}
                          className="h-7 w-7 flex-shrink-0 rounded border object-cover"
                        />
                      ) : (
                        <span className="inline-flex h-7 w-7 flex-shrink-0 items-center justify-center rounded border bg-muted text-[10px] text-muted-foreground">
                          No img
                        </span>
                      )}
                      <span className="flex-1 truncate">{p.name}</span>
                      {p.status && p.status !== "active" && (
                        <span className="text-[10px] uppercase text-muted-foreground">{p.status}</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Chọn combo hoặc tìm sản phẩm để thêm nhiều quà tặng kèm.
      </p>
    </div>
  );
}
