import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Mail, MapPin, Phone, Scale, Sparkles, CheckCircle2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { getStoreInfoForRequest } from "@/lib/request-shop";
import { telHref } from "@/lib/shop-info";
import { CompareClient } from "./_components/compare-client";

export const metadata: Metadata = {
  title: "So sánh laptop",
  description:
    "So sánh thông số kỹ thuật, giá bán và ưu điểm giữa tối đa 3 mẫu laptop để chọn máy phù hợp nhất.",
};

export default async function ComparePage() {
  const store = await getStoreInfoForRequest();

  const mapsEmbedUrl =
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3928.9916149228893!2d105.75631941243994!3d10.017549990048039!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31a08927f52a327f%3A0x99f14dab1534c6bd!2zTGFwdG9wIFRow6BuaCBWw7UgQ-G6p24gVGjGoQ!5e0!3m2!1svi!2s!4v1796230976496!5m2!1svi!2s";
  const mapsLink =
    "https://www.google.com/maps/search/?api=1&query=Laptop+Th%C3%A0nh+V%C3%B5+C%E1%BA%A7n+Th%C6%A1";

  const opening = store.opening_hours;
  const hoursParts: string[] = [];
  if (opening?.weekday) hoursParts.push(`T2-T6: ${opening.weekday}`);
  if (opening?.saturday) hoursParts.push(`T7: ${opening.saturday}`);
  else if (opening?.weekend) hoursParts.push(`Cuối tuần: ${opening.weekend}`);
  if (opening?.sunday) hoursParts.push(`CN: ${opening.sunday}`);
  if (opening?.holidays) hoursParts.push(`Lễ: ${opening.holidays}`);
  const hoursLine = hoursParts.length ? hoursParts.join(" · ") : "8:00 - 21:00";

  const phone = store.hotline ?? store.phone;
  const phoneHref = telHref(phone) ?? undefined;

  return (
    <div className="min-h-screen bg-[#f6f9fd] pb-16 dark:bg-background">
      {/* Luminous Sapphire Hero Header */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0b4f8a] via-[#1565c0] to-[#0284c7] py-7 text-white sm:py-9">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-sky-300/25 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 left-12 h-64 w-64 rounded-full bg-cyan-200/20 blur-3xl"
        />
        <div className="container relative max-w-7xl">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                <Sparkles className="h-3 w-3 text-amber-200" />
                Đối chiếu thông số trực quan · Tối đa 3 máy
              </span>
              <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                <Scale className="h-6 w-6 text-amber-200 sm:h-7 sm:w-7" />
                <span>So sánh laptop</span>
              </h1>
              <p className="max-w-2xl text-xs leading-relaxed text-white/90 sm:text-sm">
                Đặt cạnh nhau tối đa 3 mẫu laptop để tự động làm nổi bật điểm khác biệt về CPU, RAM, GPU, màn hình và giá bán.
              </p>
            </div>

            <div className="hidden flex-col gap-1.5 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-xs text-white/95 backdrop-blur-md md:flex">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 text-amber-200" />
                Tự động đánh dấu giá tốt &amp; thông số vượt trội
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 text-amber-200" />
                Lọc nhanh chỉ xem điểm khác nhau
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 text-amber-200" />
                Chia sẻ link bảng so sánh 1 chạm
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="container max-w-7xl space-y-8 pt-6 sm:space-y-10 sm:pt-7">
        <Suspense fallback={<Skeleton className="h-[420px] w-full rounded-2xl" />}>
          <CompareClient />
        </Suspense>

        {/* Store Info + Google Map */}
        <section
          aria-labelledby="compare-store-info"
          className="overflow-hidden rounded-3xl border border-slate-200/85 bg-white shadow-[0_4px_20px_-10px_rgba(15,23,42,0.05)] dark:border-border dark:bg-card"
        >
          <div className="flex items-start gap-2.5 border-b border-slate-100 px-5 py-4 sm:px-6">
            <span className="mt-1 h-5 w-1 shrink-0 rounded-full bg-gradient-to-b from-sky-500 to-blue-600" />
            <div>
              <h2 id="compare-store-info" className="text-base font-extrabold text-slate-900 sm:text-lg dark:text-foreground">
                Đến cửa hàng xem &amp; test máy trực tiếp
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                Còn phân vân giữa các mẫu máy? Ghé trực tiếp cửa hàng để trải nghiệm bàn phím, màn hình và hiệu năng thực tế.
              </p>
            </div>
          </div>

          <div className="grid gap-0 lg:grid-cols-[minmax(0,380px)_1fr]">
            <div className="space-y-4 p-5 sm:p-6">
              <div>
                <p className="text-base font-bold text-slate-900 dark:text-foreground">{store.name}</p>
                {store.description ? (
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm">{store.description}</p>
                ) : null}
              </div>

              <ul className="space-y-3 text-sm">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                    <Phone className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Hotline hỗ trợ
                    </span>
                    {phoneHref ? (
                      <a href={phoneHref} className="mt-0.5 block font-bold text-slate-800 hover:text-sky-700">
                        {phone}
                      </a>
                    ) : (
                      <span className="mt-0.5 block font-bold text-slate-800">{phone}</span>
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <MapPin className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Địa chỉ
                    </span>
                    <span className="mt-0.5 block text-slate-800">{store.address}</span>
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Mail className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Email
                    </span>
                    <a
                      href={`mailto:${store.email}`}
                      className="mt-0.5 block break-all text-slate-800 hover:text-sky-700"
                    >
                      {store.email}
                    </a>
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                    <Clock className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Giờ mở cửa
                    </span>
                    <span className="mt-0.5 block text-slate-800">{hoursLine}</span>
                  </span>
                </li>
              </ul>

              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  href={mapsLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-sky-700"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Mở chỉ đường
                </Link>
                <Link
                  href="/tra-cuu-bao-hanh"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
                >
                  Tra cứu bảo hành
                </Link>
              </div>
            </div>

            <div className="min-h-[280px] border-t border-slate-100 lg:min-h-[380px] lg:border-l lg:border-t-0">
              <iframe
                src={mapsEmbedUrl}
                title={`Bản đồ - ${store.name}`}
                className="h-full min-h-[280px] w-full lg:min-h-[380px]"
                style={{ border: 0 }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
