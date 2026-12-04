import type { Metadata } from "next";
import { env } from "@/lib/env";

const BASE_URL = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

export const metadata: Metadata = {
  title: "Test Loa Laptop Online — Kiểm Tra Loa Trái Phải (L/R) & Độ Rè Loa",
  description:
    "Công cụ test loa laptop online miễn phí: phát âm thanh stereo từng kênh trái/phải (Left/Right) để kiểm tra loa rè, mất tiếng hoặc lệch âm lượng.",
  keywords: [
    "test loa laptop online",
    "test loa trái phải",
    "kiểm tra loa laptop bị rè",
    "speaker test online",
    "test âm thanh stereo",
  ],
  alternates: { canonical: `${BASE_URL}/test-laptop/speakers` },
  openGraph: {
    title: "Test Loa Laptop Online — Kiểm Tra Loa Trái Phải (L/R)",
    description: "Kiểm tra nhanh chất lượng loa laptop trái/phải và phát hiện lỗi rè loa ngay trên trình duyệt.",
    url: `${BASE_URL}/test-laptop/speakers`,
    type: "website",
    locale: "vi_VN",
  },
};

export default function SpeakersTestLayout({ children }: { children: React.ReactNode }) {
  return children;
}
