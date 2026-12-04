/**
 * Helper áp dụng object `filters` vào Supabase PostgrestFilterBuilder.
 *
 * Hỗ trợ các operator suffix (rất giống Django ORM):
 * - `__in`     → `.in(col, csv)`  – match 1 trong nhiều giá trị (vd category_id__in=id1,id2,id3)
 * - `__neq`    → `.neq(col, v)`
 * - `__gt`     → `.gt(col, v)`
 * - `__gte`    → `.gte(col, v)`
 * - `__lt`     → `.lt(col, v)`
 * - `__lte`    → `.lte(col, v)`
 * - `__ilike`  → `.ilike(col, v)` (cho full-text đơn giản)
 *
 * Không có suffix → `.eq(col, v)` (mặc định).
 *
 * Trả về cùng builder để chain tiếp.
 *
 * Lưu ý: kiểu `any` vì supabase-js builder rất khó generic hoá (chainable + filter methods).
 */
/* eslint-disable @typescript-eslint/no-explicit-any */

export function applyFilters<Q>(q: Q, filters: Record<string, unknown> | null | undefined): Q {
  if (!filters) return q;
  let builder = q as any;
  for (const [k, v] of Object.entries(filters)) {
    if (v === null || v === undefined || v === "") continue;

    if (k.endsWith("__in")) {
      const col = k.slice(0, -4);
      const arr = String(v)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (arr.length === 0) continue;
      if (arr.length === 1) {
        builder = builder.eq(col, arr[0]);
      } else {
        builder = builder.in(col, arr);
      }
      continue;
    }
    if (k.endsWith("__neq")) {
      builder = builder.neq(k.slice(0, -5), String(v));
      continue;
    }
    if (k.endsWith("__gt")) {
      builder = builder.gt(k.slice(0, -4), String(v));
      continue;
    }
    if (k.endsWith("__gte")) {
      builder = builder.gte(k.slice(0, -5), String(v));
      continue;
    }
    if (k.endsWith("__lt")) {
      builder = builder.lt(k.slice(0, -3), String(v));
      continue;
    }
    if (k.endsWith("__lte")) {
      builder = builder.lte(k.slice(0, -4), String(v));
      continue;
    }
    if (k.endsWith("__ilike")) {
      builder = builder.ilike(k.slice(0, -7), String(v));
      continue;
    }

    builder = builder.eq(k, v as string | number | boolean);
  }
  return builder as Q;
}
