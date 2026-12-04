import type { Metadata } from "next";
import { env } from "@/lib/env";

const BASE_URL = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

export const metadata: Metadata = {
  title: "Test Bàn Phím Laptop Online Miễn Phí — Kiểm Tra Phím Liệt, Kẹt Phím",
  description:
    "Công cụ test bàn phím laptop & PC online miễn phí ngay trên trình duyệt. Phát hiện nhanh phím chết, liệt phím, kẹt phím, có âm thanh phản hồi trực quan.",
  keywords: [
    "test bàn phím online",
    "test bàn phím laptop",
    "kiểm tra phím liệt",
    "keyboard tester online",
    "test keyboard",
  ],
  alternates: { canonical: `${BASE_URL}/test-laptop/keyboard` },
  openGraph: {
    title: "Test Bàn Phím Laptop Online Miễn Phí",
    description: "Kiểm tra nhanh toàn bộ phím bấm trên laptop/PC, phát hiện phím liệt hoặc kẹt phím.",
    url: `${BASE_URL}/test-laptop/keyboard`,
    type: "website",
    locale: "vi_VN",
  },
};

export default function KeyboardTestLayout({ children }: { children: React.ReactNode }) {
  return children;
}
