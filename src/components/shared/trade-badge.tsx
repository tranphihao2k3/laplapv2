/**
 * TradeBadge — Logo "Đã thông báo Bộ Công Thương".
 *
 * Theo Nghị định 52/2013/NĐ-CP (sửa đổi bởi 85/2021/NĐ-CP), Điều 53 khoản 1:
 *   Website TMĐT bán hàng có chức năng đặt hàng trực tuyến BẮT BUỘC gắn logo
 *   "Đã thông báo/đăng ký với Bộ Công Thương" trỏ về trang tra cứu trên
 *   online.gov.vn.
 */
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { getStoreInfoCached } from "@/lib/store-info-cached";

interface Props {
  className?: string;
}

export async function TradeBadge({ className }: Props) {
  const store = await getStoreInfoCached();
  const rawUrl = store.legal.bo_cong_thuong_url?.trim();
  const url = rawUrl && !rawUrl.includes("PLACEHOLDER") ? rawUrl : "https://online.gov.vn";

  return (
    <Link
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={`Đã thông báo Bộ Công Thương — ${url}`}
      aria-label="Đã thông báo với Bộ Công Thương"
      className={`group inline-flex items-center gap-2.5 rounded-xl border border-sky-200 bg-gradient-to-r from-sky-50 via-white to-blue-50 px-3 py-1.5 text-xs transition-all hover:border-sky-400 hover:shadow-sm dark:border-sky-800 dark:from-sky-950/50 dark:to-blue-950/40 ${className ?? ""}`}
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-600 to-blue-700 text-white shadow-xs">
        <CheckCircle2 className="h-4 w-4" />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-[9.5px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
          Đã thông báo
        </span>
        <span className="text-[12px] font-extrabold text-blue-900 dark:text-white">
          BỘ CÔNG THƯƠNG
        </span>
      </span>
    </Link>
  );
}
