import type { Metadata } from "next";
import { env } from "@/lib/env";

const BASE_URL = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

export const metadata: Metadata = {
  title: "Test Webcam & Micro Laptop Online Miễn Phí — Kiểm Tra Camera, Mic",
  description:
    "Công cụ test webcam và micro laptop online trực tiếp trên trình duyệt: kiểm tra độ nét camera, ghi âm và nghe lại giọng nói để test mic nhanh chóng.",
  keywords: [
    "test webcam online",
    "test camera laptop",
    "test mic laptop online",
    "kiểm tra micro trực tuyến",
    "mic test online",
  ],
  alternates: { canonical: `${BASE_URL}/test-laptop/camera-mic` },
  openGraph: {
    title: "Test Webcam & Micro Laptop Online Miễn Phí",
    description: "Xem trực tiếp hình ảnh webcam và ghi âm nghe lại để kiểm tra micro laptop.",
    url: `${BASE_URL}/test-laptop/camera-mic`,
    type: "website",
    locale: "vi_VN",
  },
};

export default function CameraMicTestLayout({ children }: { children: React.ReactNode }) {
  return children;
}
