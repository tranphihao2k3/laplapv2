import { notFound } from "next/navigation";

// Tạm ẩn /pc-builder (bao gồm /saved và /[slug]) khỏi client.
// Xoá file layout này khi muốn mở lại trang PC Builder.
export default function PcBuilderHiddenLayout() {
  notFound();
}
