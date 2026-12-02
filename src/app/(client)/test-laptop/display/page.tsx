"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Monitor, ArrowLeft } from "lucide-react";

const colors = [
  { name: "Đen (Kiểm tra điểm sáng)", color: "bg-black" },
  { name: "Trắng (Kiểm tra điểm chết tối)", color: "bg-white" },
  { name: "Đỏ (Red color check)", color: "bg-red-500" },
  { name: "Xanh lá (Green color check)", color: "bg-green-500" },
  { name: "Xanh dương (Blue color check)", color: "bg-blue-500" },
  { name: "Xám (Gray scale/uniformity)", color: "bg-zinc-500" },
];

export default function DisplayPage() {
  const router = useRouter();
  const fullscreenRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentColorIdx, setCurrentColorIdx] = useState(0);

  const lockScroll = () => {
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.body.classList.add("display-fullscreen");
  };

  const unlockScroll = () => {
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
    document.body.classList.remove("display-fullscreen");
  };

  const enterFullscreen = () => {
    lockScroll();
    setCurrentColorIdx(0);
    setIsFullscreen(true);
    const target = fullscreenRef.current ?? document.documentElement;
    if (target.requestFullscreen) {
      target.requestFullscreen().catch(() => {});
    }
  };

  const exitFullscreen = () => {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    unlockScroll();
    setIsFullscreen(false);
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        unlockScroll();
        setIsFullscreen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isFullscreen) return;
      if (e.key === "Escape") {
        e.preventDefault();
        exitFullscreen();
      } else if (e.key === "ArrowRight" || e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setCurrentColorIdx((p) => (p + 1) % colors.length);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setCurrentColorIdx((p) => (p - 1 + colors.length) % colors.length);
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      window.removeEventListener("keydown", handleKeyDown);
      unlockScroll();
    };
  }, [isFullscreen]);

  const handleScreenClick = () => {
    if (isFullscreen) {
      setCurrentColorIdx((p) => (p + 1) % colors.length);
    }
  };

  const fullscreenNode = (
    <div
      ref={fullscreenRef}
      onClick={handleScreenClick}
      className={
        isFullscreen
          ? `fixed inset-0 z-[2147483647] h-screen w-screen overflow-hidden select-none cursor-pointer ${colors[currentColorIdx].color}`
          : "pointer-events-none fixed left-0 top-0 h-px w-px overflow-hidden opacity-0"
      }
    />
  );

  if (isFullscreen) {
    return typeof document !== "undefined" ? createPortal(fullscreenNode, document.body) : fullscreenNode;
  }

  return (
    <>
      {typeof document !== "undefined" ? createPortal(fullscreenNode, document.body) : null}
      <div className="container mx-auto max-w-3xl px-4 py-8">
      <Button
        variant="ghost"
        className="mb-4"
        onClick={() => router.push("/test-laptop")}
      >
        <ArrowLeft className="mr-2 h-4 w-4" />
        Quay lại
      </Button>
      <Card>
        <CardHeader>
          <CardTitle>Test Màn hình</CardTitle>
          <CardDescription>
            Kiểm tra điểm chết (Dead pixel) và dải màu (Gradient) ở chế độ toàn màn hình.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 py-12 text-center">
            <Monitor className="h-16 w-16 mb-4 text-zinc-900 opacity-80" />
            <h3 className="text-lg font-semibold mb-2">Kiểm tra điểm chết màn hình</h3>
            <p className="max-w-md text-sm text-zinc-500 mb-4">
              Màn hình sẽ hiển thị các màu cơ bản (Đen, Trắng, Đỏ, Xanh lá, Xanh dương) toàn màn hình.
              Vui lòng nhìn kỹ xem có chấm sáng bất thường (điểm sáng) hoặc chấm đen (điểm chết) nào không.
            </p>
            {/* Hướng dẫn nằm ở đây vì lúc fullscreen chỉ hiện màu thuần, không có chữ */}
            <div className="mb-6 max-w-md rounded-lg border border-zinc-200 bg-white px-4 py-3 text-left text-xs text-zinc-600">
              <p className="mb-1.5 font-semibold text-zinc-900">Cách dùng khi vào toàn màn hình:</p>
              <p className="mb-1">
                <span className="font-medium text-zinc-900">Click chuột</span> hoặc{" "}
                <span className="font-medium text-zinc-900">Space</span> /{" "}
                <span className="font-medium text-zinc-900">→</span> để sang màu kế tiếp
              </p>
              <p className="mb-1">
                <span className="font-medium text-zinc-900">←</span> để về màu trước
              </p>
              <p>
                <span className="font-medium text-zinc-900">Esc</span> để thoát
              </p>
            </div>
            <Button
              size="lg"
              className="bg-zinc-900 text-white hover:bg-zinc-700 px-8"
              onClick={enterFullscreen}
            >
              Bắt đầu Fullscreen (Toàn màn hình)
            </Button>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold">Các màu sẽ hiển thị:</h4>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {colors.map((c, i) => (
                <div key={i} className="flex items-center gap-2 rounded-lg border p-2 text-xs font-medium">
                  <div className={`h-6 w-6 rounded border border-zinc-200 ${c.color}`} />
                  <span className="truncate">{c.name.split(" ")[0]}</span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
    </>
  );
}
