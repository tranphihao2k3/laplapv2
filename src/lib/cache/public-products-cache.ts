import { revalidatePath } from "next/cache";

type CacheEntry<T> = {
  data: T;
  expiresAt: number;
};

const CACHE_TTL_MS = 60_000;
const MAX_ENTRIES = 120;

const globalStore = globalThis as unknown as {
  __publicProductsCache?: Map<string, CacheEntry<unknown>>;
};

function getMap(): Map<string, CacheEntry<unknown>> {
  if (!globalStore.__publicProductsCache) {
    globalStore.__publicProductsCache = new Map();
  }
  return globalStore.__publicProductsCache;
}

export function getPublicProductsCache<T>(key: string): T | null {
  const map = getMap();
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    map.delete(key);
    return null;
  }
  return entry.data as T;
}

export function setPublicProductsCache<T>(key: string, data: T, ttlMs = CACHE_TTL_MS): void {
  const map = getMap();
  if (map.size >= MAX_ENTRIES) {
    const firstKey = map.keys().next().value;
    if (firstKey !== undefined) map.delete(firstKey);
  }
  map.set(key, { data, expiresAt: Date.now() + ttlMs });
}

/**
 * Xóa toàn bộ cache sản phẩm công khai trên server + trigger ISR revalidate cho `/` và `/products`.
 * Gọi sau khi Admin thêm/sửa/xóa sản phẩm hoặc POS bán hàng xong.
 */
export function invalidateStorefrontCache(): void {
  getMap().clear();
  try {
    revalidatePath("/");
    revalidatePath("/products");
    revalidatePath("/products/[slug]", "page");
  } catch {
    // Bỏ qua nếu gọi ngoài request context (VD: script/test)
  }
}
