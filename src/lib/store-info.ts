import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Thông tin cửa hàng + thông tin pháp lý đầy đủ (dùng cho trang pháp lý,
 * footer, contact… theo Nghị định 52/2013 + 85/2021 về TMĐT).
 *
 * Nguồn dữ liệu (single-shop mode):
 *   1. Bảng `settings` (group "store", "legal", "contact") — đọc qua admin client.
 *   2. DEFAULTS trong file này — fallback cuối cùng nếu DB lỗi.
 *
 * Tham số `shopId` được giữ để tương thích ngược với call-site cũ, nhưng
 * BỊ BỎ QUA. Multi-shop đã được gỡ bỏ (xem migration: 2026-10-15).
 *
 * Cache:
 *   - React `cache()` — trong 1 request nhiều component dùng chung kết quả.
 *   - Next.js `unstable_cache()` (xem store-info-cached.ts) cho cache xuyên
 *     request, tách theo tag.
 *
 * Cache tags (set bởi store-info-cached.ts):
 *   - "store-info", "store-legal", "store-contact"
 *
 * Invalidate khi admin lưu:
 *   - revalidateTag("store-info")
 *   - revalidateTag("store-legal")
 *   - revalidateTag("store-contact")
 */

// ===== Contact Channels =====
export type ContactChannel = {
  icon: string;
  label: string;
  value: string;
  link?: string;
  type: "phone" | "zalo" | "email" | "messenger" | "telegram" | "other";
};

export type OpeningHours = {
  weekday?: string;
  weekend?: string;
  saturday?: string;
  sunday?: string;
  holidays?: string;
};

export type SocialLinks = {
  facebook?: string;
  zalo?: string;
  website?: string;
  tiktok?: string;
  youtube?: string;
  instagram?: string;
};
export type StoreInfo = {
  // Thông tin cơ bản
  name: string;
  description: string;
  address: string;
  phone: string;
  email: string;
  // Thông tin bổ sung cho client
  hotline?: string;
  warranty_months?: number;
  return_policy_days?: number;
  shipping_info?: string;
  // Thông tin liên hệ (contact page)
  contact_channels?: ContactChannel[];
  opening_hours?: OpeningHours;
  social_links?: SocialLinks;
  // Thông tin pháp lý (NN 52/2013 + 85/2021)
  legal: LegalInfo;
  // Multi-shop metadata — luôn null sau khi gỡ multi-shop, giữ để tương thích type.
  shop_id?: string | null;
};

export type LegalInfo = {
  /** Tên thương nhân / tên doanh nghiệp đầy đủ (dùng cho hoá đơn, hợp đồng). */
  business_name: string;
  /** Mã số thuế. */
  tax_id: string;
  /** Số Giấy chứng nhận đăng ký doanh nghiệp. */
  business_registration_number: string;
  /** Nơi cấp Giấy chứng nhận ĐKDN. */
  business_registration_issued_by: string;
  /** Ngày cấp (YYYY-MM-DD). */
  business_registration_issued_date: string;
  /** Họ tên người đại diện pháp luật. */
  legal_representative: string;
  /** Chức vụ. */
  legal_representative_title: string;
  /** Số điện thoại người chịu trách nhiệm quản lý nội dung (NN 52/2013 Điều 29). */
  content_manager_phone: string;
  /** Email người chịu trách nhiệm quản lý nội dung. */
  content_manager_email: string;
  /** Link đến trang tra cứu "Đã thông báo/đăng ký với Bộ Công Thương". */
  bo_cong_thuong_url: string;
  /** Ngày thông báo/đăng ký (YYYY-MM-DD) — hiển thị trên badge. */
  bo_cong_thuong_notified_at: string;
};

const DEFAULTS_LEGAL: LegalInfo = {
  business_name: "CÔNG TY TNHH THƯƠNG MẠI DỊCH VỤ LAPTOP THÀNH VÕ",
  tax_id: "1800123456",
  business_registration_number: "1800123456",
  business_registration_issued_by: "Sở Kế hoạch và Đầu tư thành phố Cần Thơ",
  business_registration_issued_date: "2019-03-15",
  legal_representative: "Nguyễn Văn A",
  legal_representative_title: "Giám đốc",
  content_manager_phone: "1900 1234",
  content_manager_email: "info@laplap.vn",
  bo_cong_thuong_url: "https://online.gov.vn/Home/App/Details/PLACEHOLDER",
  bo_cong_thuong_notified_at: "2025-01-01",
};

const DEFAULTS: Omit<StoreInfo, "legal"> = {
  name: "Laptop Thành Võ",
  description:
    "Laptop Thành Võ là hệ thống bán lẻ laptop chính hãng hàng đầu tại Cần Thơ. Cung cấp laptop Apple, Dell, ASUS, Lenovo, HP… chính hãng 100%, giá tốt, trả góp 0%, bảo hành và sửa chữa uy tín.",
  address: "123 Nguyễn Văn Cừ, Ninh Kiều, Cần Thơ",
  phone: "1900 1234",
  email: "info@laplap.vn",
  hotline: "1900 1234",
  warranty_months: 12,
  return_policy_days: 30,
  shipping_info: "Nội thành Cần Thơ trong 2 giờ, hỗ trợ ship toàn quốc",
  contact_channels: [
    { icon: "phone", label: "Hotline bán hàng", value: "1900 1234", type: "phone" },
    { icon: "headphones", label: "Hỗ trợ kỹ thuật", value: "1900 1234", type: "phone" },
    { icon: "message-circle", label: "Zalo / WhatsApp", value: "0901 234 567", link: "https://zalo.me/0901234567", type: "zalo" },
    { icon: "mail", label: "Email", value: "info@laplap.vn", type: "email" },
  ],
  opening_hours: {
    weekday: "8:00 - 21:00",
    saturday: "8:00 - 22:00",
    sunday: "9:00 - 20:00",
  },
  social_links: {
    facebook: "https://facebook.com/laplapcantho",
    zalo: "https://zalo.me/laplapcantho",
    website: "https://laplap.vn",
  },
};

function asString(v: unknown): string | null {
  if (typeof v === "string") return v.trim() || null;
  if (typeof v === "number") return String(v);
  return null;
}

function asJson<T>(v: unknown): T | null {
  if (typeof v === "string") {
    try {
      return JSON.parse(v) as T;
    } catch {
      return null;
    }
  }
  if (typeof v === "object" && v !== null) {
    return v as T;
  }
  return null;
}

/**
 * Public entry: trả StoreInfo.
 * Tham số `shopId` bị bỏ qua (single-shop mode).
 */
export const getStoreInfo = cache(
  async (_shopId?: string | null): Promise<StoreInfo> => {
    try {
      const supabase = createAdminClient();
      const { data } = await supabase
        .from("settings")
        .select("key,value,group_name,shop_id")
        .in("group_name", ["store", "legal", "contact"])
        .order("group_name", { ascending: true })
        .order("key", { ascending: true })
        .order("id", { ascending: true });

      const rows = (data ?? []) as Array<{
        key: string | null;
        value: unknown;
        group_name?: string | null;
        shop_id?: string | null;
      }>;

      // Giá trị seed mặc định cũ (tránh trường hợp bảng settings còn bản ghi trùng
      // từ thời multi-shop/seed có UUID lớn hơn ghi đè lên giá trị thật Admin đã lưu).
      const SEED_PLACEHOLDERS = new Set<string>([
        "https://online.gov.vn/Home/App/Details/PLACEHOLDER",
        "1800123456",
        "2025-01-01",
        "2019-03-15",
        "Sở Kế hoạch và Đầu tư thành phố Cần Thơ",
        "CÔNG TY TNHH THƯƠNG MẠI DỊCH VỤ LAPTOP THÀNH VÕ",
      ]);

      const rawMap = new Map<string, unknown>();
      for (const r of rows) {
        if (!r.key) continue;
        const valStr = typeof r.value === "string" ? r.value.trim() : "";
        const isSeedPlaceholder =
          valStr.includes("PLACEHOLDER") || SEED_PLACEHOLDERS.has(valStr);
        // Nếu đã có giá trị thật cho key này thì không cho bản ghi seed cũ ghi đè
        if (isSeedPlaceholder && rawMap.has(r.key)) {
          continue;
        }
        // Ngược lại, nếu giá trị đang giữ trong map là seed cũ và bản ghi mới là giá trị thật → ghi đè
        rawMap.set(r.key, r.value);
      }
      const map = new Map<string, string>();
      for (const [k, v] of rawMap) {
        const val = asString(v);
        if (val) map.set(k, val);
      }

      const resolvedPhone = map.get("phone") ?? DEFAULTS.phone;
      const resolvedHotline = map.get("hotline") ?? resolvedPhone;
      const resolvedEmail = map.get("email") ?? DEFAULTS.email;
      const rawContentPhone = map.get("legal.content_manager_phone");
      const contentManagerPhone =
        rawContentPhone && rawContentPhone !== "1900 1234"
          ? rawContentPhone
          : resolvedHotline;

      const legal: LegalInfo = {
        business_name: map.get("legal.business_name") ?? DEFAULTS_LEGAL.business_name,
        tax_id: map.get("legal.tax_id") ?? DEFAULTS_LEGAL.tax_id,
        business_registration_number:
          map.get("legal.business_registration_number") ??
          DEFAULTS_LEGAL.business_registration_number,
        business_registration_issued_by:
          map.get("legal.business_registration_issued_by") ??
          DEFAULTS_LEGAL.business_registration_issued_by,
        business_registration_issued_date:
          map.get("legal.business_registration_issued_date") ??
          DEFAULTS_LEGAL.business_registration_issued_date,
        legal_representative:
          map.get("legal.legal_representative") ?? DEFAULTS_LEGAL.legal_representative,
        legal_representative_title:
          map.get("legal.legal_representative_title") ??
          DEFAULTS_LEGAL.legal_representative_title,
        content_manager_phone: contentManagerPhone,
        content_manager_email:
          map.get("legal.content_manager_email") ?? resolvedEmail,
        bo_cong_thuong_url:
          map.get("legal.bo_cong_thuong_url") ?? DEFAULTS_LEGAL.bo_cong_thuong_url,
        bo_cong_thuong_notified_at:
          map.get("legal.bo_cong_thuong_notified_at") ??
          DEFAULTS_LEGAL.bo_cong_thuong_notified_at,
      };

      const zaloDigits = resolvedHotline.replace(/[^\d]/g, "");

      const dynamicDefaultChannels: ContactChannel[] = [
        { icon: "phone", label: "Hotline bán hàng", value: resolvedHotline, type: "phone" },
        { icon: "headphones", label: "Hỗ trợ kỹ thuật", value: resolvedHotline, type: "phone" },
        {
          icon: "message-circle",
          label: "Zalo tư vấn",
          value: resolvedHotline,
          link: zaloDigits ? `https://zalo.me/${zaloDigits}` : undefined,
          type: "zalo",
        },
        { icon: "mail", label: "Email", value: resolvedEmail, type: "email" },
      ];

      // Parse contact settings (stored as JSON object hoặc JSON string)
      const parsedChannels = asJson<ContactChannel[]>(rawMap.get("contact_channels"));
      const contact_channels = (parsedChannels ?? dynamicDefaultChannels).map((ch) => {
        const val = (ch.value ?? "").trim();
        if (val === "1900 1234" || val === "0901 234 567") {
          return {
            ...ch,
            value: resolvedHotline,
            link:
              ch.type === "zalo" && zaloDigits
                ? `https://zalo.me/${zaloDigits}`
                : ch.link,
          };
        }
        return ch;
      });
      const opening_hours =
        asJson<OpeningHours>(rawMap.get("opening_hours")) ?? DEFAULTS.opening_hours;
      const social_links =
        asJson<SocialLinks>(rawMap.get("social_links")) ?? DEFAULTS.social_links;

      return {
        name: map.get("name") ?? DEFAULTS.name,
        description: map.get("description") ?? DEFAULTS.description,
        address: map.get("address") ?? DEFAULTS.address,
        phone: resolvedPhone,
        email: resolvedEmail,
        hotline: resolvedHotline,
        warranty_months: parseInt(map.get("warranty_months") ?? "") || DEFAULTS.warranty_months,
        return_policy_days: parseInt(map.get("return_policy_days") ?? "") || DEFAULTS.return_policy_days,
        shipping_info: map.get("shipping_info") ?? DEFAULTS.shipping_info,
        contact_channels,
        opening_hours,
        social_links,
        legal,
        shop_id: null, // multi-shop removed
      };
    } catch {
      return { ...DEFAULTS, legal: DEFAULTS_LEGAL, shop_id: null };
    }
  },
);

/**
 * Lightweight variant — chỉ trả name/phone/email/address (không kèm legal).
 * Dùng cho header/navbar khi không cần legal.
 */
export type StoreContact = Pick<StoreInfo, "name" | "phone" | "email" | "address">;

export async function getStoreContact(_shopId?: string | null): Promise<StoreContact> {
  const info = await getStoreInfo();
  return {
    name: info.name,
    phone: info.phone,
    email: info.email,
    address: info.address,
  };
}
