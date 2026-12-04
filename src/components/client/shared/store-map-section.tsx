"use client";

import Link from "next/link";
import { Clock, Mail, MapPin, Navigation, Phone } from "lucide-react";
import { useStoreSettings } from "@/components/client/layout/use-store-settings";
import { cn } from "@/lib/utils";

const MAPS_EMBED_URL =
  "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3928.9916149228893!2d105.75631941243994!3d10.017549990048039!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31a08927f52a327f%3A0x99f14dab1534c6bd!2zTGFwdG9wIFRow6BuaCBWw7UgQ-G6p24gVGjGoQ!5e0!3m2!1svi!2s!4v1796230976496!5m2!1svi!2s";

const MAPS_LINK =
  "https://www.google.com/maps/search/?api=1&query=Laptop+Th%C3%A0nh+V%C3%B5+C%E1%BA%A7n+Th%C6%A1";

type Props = {
  title?: string;
  subtitle?: string;
  className?: string;
  contained?: boolean;
};

export function StoreMapSection({
  title = "Bản đồ & Địa chỉ cửa hàng",
  subtitle = "Ghé trực tiếp cửa hàng tại Cần Thơ để xem máy, test phần cứng và nhận tư vấn tận tâm.",
  className,
  contained = true,
}: Props) {
  const { settings } = useStoreSettings();

  const storeName = settings?.name || "Laptop Thành Võ Cần Thơ";
  const phone = settings?.hotline || settings?.phone || "097 890 96 07";
  const address = settings?.address || "Ninh Kiều, Cần Thơ";
  const email = settings?.email || "";
  const phoneHref = `tel:${phone.replace(/[^\d+]/g, "")}`;

  const opening = settings?.opening_hours;
  const hoursParts: string[] = [];
  if (opening?.weekday) hoursParts.push(`T2–T6: ${opening.weekday}`);
  if (opening?.saturday) hoursParts.push(`T7: ${opening.saturday}`);
  else if (opening?.weekend) hoursParts.push(`Cuối tuần: ${opening.weekend}`);
  if (opening?.sunday) hoursParts.push(`CN: ${opening.sunday}`);
  const hoursLine = hoursParts.length > 0 ? hoursParts.join(" · ") : "8:00 - 21:00 hằng ngày";

  const content = (
    <section
      aria-label={title}
      className="overflow-hidden rounded-3xl border border-slate-200/85 bg-white shadow-[0_4px_24px_-12px_rgba(15,23,42,0.06)] dark:border-border dark:bg-card"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-border sm:px-6">
        <div className="flex items-start gap-2.5">
          <span className="mt-1 h-5 w-1 shrink-0 rounded-full bg-gradient-to-b from-sky-500 to-blue-600" />
          <div>
            <h2 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg dark:text-foreground">
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px] dark:text-muted-foreground">
              {subtitle}
            </p>
          </div>
        </div>

        <Link
          href={MAPS_LINK}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-sky-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-sky-700"
        >
          <Navigation className="h-3.5 w-3.5" />
          <span>Chỉ đường Google Maps</span>
        </Link>
      </div>

      {/* Body: Left Info + Right Lazy Google Map */}
      <div className="grid gap-0 lg:grid-cols-[minmax(0,360px)_1fr]">
        <div className="flex flex-col justify-between space-y-5 p-5 sm:p-6">
          <div className="space-y-4">
            <div>
              <p className="text-base font-extrabold text-slate-900 dark:text-foreground">
                {storeName}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-muted-foreground">
                Hỗ trợ kiểm tra máy trực tiếp, nâng cấp RAM/SSD lấy liền, trả góp 0% và bảo hành điện tử.
              </p>
            </div>

            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <Phone className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                    Hotline tư vấn
                  </span>
                  <a
                    href={phoneHref}
                    className="mt-0.5 block font-extrabold text-slate-900 hover:text-sky-700 dark:text-foreground"
                  >
                    {phone}
                  </a>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <MapPin className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                    Địa chỉ cửa hàng
                  </span>
                  <span className="mt-0.5 block text-[13px] font-medium leading-snug text-slate-800 dark:text-foreground">
                    {address}
                  </span>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Clock className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                    Giờ mở cửa
                  </span>
                  <span className="mt-0.5 block text-[13px] font-medium text-slate-800 dark:text-foreground">
                    {hoursLine}
                  </span>
                </div>
              </li>

              {email && (
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Mail className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                      Email
                    </span>
                    <a
                      href={`mailto:${email}`}
                      className="mt-0.5 block break-all text-[13px] font-medium text-slate-800 hover:text-sky-700 dark:text-foreground"
                    >
                      {email}
                    </a>
                  </div>
                </li>
              )}
            </ul>
          </div>

          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-border">
            <a
              href={phoneHref}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-3.5 py-2 text-xs font-bold text-sky-700 transition-colors hover:bg-sky-600 hover:text-white"
            >
              <Phone className="h-3.5 w-3.5" />
              Gọi ngay
            </a>
            <Link
              href="/contact"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700"
            >
              Gửi lời nhắn
            </Link>
          </div>
        </div>

        <div className="min-h-[280px] border-t border-slate-100 bg-slate-50 dark:border-border lg:min-h-[360px] lg:border-l lg:border-t-0">
          <iframe
            src={MAPS_EMBED_URL}
            title={`Bản đồ - ${storeName}`}
            className="h-full min-h-[280px] w-full lg:min-h-[360px]"
            style={{ border: 0 }}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        </div>
      </div>
    </section>
  );

  if (!contained) {
    return <div className={className}>{content}</div>;
  }

  return <div className={cn("container py-6 sm:py-8", className)}>{content}</div>;
}
