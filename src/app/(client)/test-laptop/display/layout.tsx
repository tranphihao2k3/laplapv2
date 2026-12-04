import type { Metadata } from "next";
import { env } from "@/lib/env";

const BASE_URL = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

export const metadata: Metadata = {
  title: "Test Màn Hình Laptop Online — Kiểm Tra Điểm Chết, Hở Sáng, Màu Sắc",
  description:
    "Công cụ test màn hình laptop toàn màn hình miễn phí: kiểm tra điểm chết (dead pixel), lỗi hở sáng, ám màu và độ mượt dải màu trực tiếp trên trình duyệt.",
  keywords: [
    "test màn hình laptop",
    "test điểm chết màn hình",
    "kiểm tra hở sáng màn hình",
    "dead pixel test online",
    "test màn hình online",
  ],
  alternates: { canonical: `${BASE_URL}/test-laptop/display` },
  openGraph: {
    title: "Test Màn Hình Laptop Online — Kiểm Tra Điểm Chết & Hở Sáng",
    description: "Chuyển màu toàn màn hình để phát hiện điểm chết, hở sáng và lỗi hiển thị trên laptop.",
    url: `${BASE_URL}/test-laptop/display`,
    type: "website",
    locale: "vi_VN",
  },
};

export default function DisplayTestLayout({ children }: { children: React.ReactNode }) {
  return children;
}
