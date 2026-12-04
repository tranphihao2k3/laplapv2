/**
 * Helpers lấy thông tin cửa hàng trong server context.
 *
 * Dùng bản cached (`getStoreInfoCached`, `getBrandNameCached`) để tránh
 * query Supabase `settings` lặp lại trên mỗi request trang sản phẩm / chi tiết.
 * Khi Admin lưu Settings, `revalidateTag("store-info")` / `"brand-name"` sẽ tự làm mới.
 */
import { type StoreInfo, type StoreContact } from "@/lib/store-info";
import { getStoreInfoCached } from "@/lib/store-info-cached";
import { type ShopInfo } from "@/lib/shop-info";
import { getBrandEmailAsync } from "@/lib/brand";
import { getBrandNameCached } from "@/lib/brand-cached";

/**
 * @deprecated Multi-shop removed. Middleware không còn resolve `x-shop-id`.
 */
export async function getShopIdFromRequest(): Promise<string | null> {
  return null;
}

export async function getStoreInfoForRequest(): Promise<StoreInfo> {
  return getStoreInfoCached();
}

export async function getStoreContactForRequest(): Promise<StoreContact> {
  const info = await getStoreInfoCached();
  return {
    name: info.name,
    phone: info.phone,
    email: info.email,
    address: info.address,
  };
}

export async function getShopInfoForRequest(): Promise<ShopInfo> {
  const store = await getStoreInfoCached();
  return {
    shop_id: null,
    name: store.name || "Laptop Thành Võ",
    phone: store.phone || null,
    email: store.email || null,
    address: store.address || null,
    primary_domain: null,
    allowed_domains: [],
  };
}

export async function getBrandNameForRequest(): Promise<string> {
  return getBrandNameCached();
}

export async function getBrandEmailForRequest(): Promise<string> {
  return getBrandEmailAsync();
}
