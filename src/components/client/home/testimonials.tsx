"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Phone, ShieldCheck, ShoppingBag } from "lucide-react";
import { Reveal } from "./reveal";
import { SectionHeader } from "./section-header";

type RecentBuyer = {
  id: string;
  customerName: string;
  maskedPhone: string;
  initials: string;
  productName: string;
  productSlug: string | null;
  purchasedAt: string | null;
};

function fmtDate(d: string | null): string {
  if (!d) return "";
  try {
    return new Date(d).toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

export function Testimonials() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [shouldFetch, setShouldFetch] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<RecentBuyer[]>([]);
  const [totalOrders, setTotalOrders] = useState<number>(0);

  // Chỉ tải dữ liệu khi người dùng cuộn gần tới mục này (hoặc sau khi trang đã idle)
  // để không làm chậm tốc độ tải ban đầu của trang chủ.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || shouldFetch) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldFetch(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px 0px" },
    );
    observer.observe(el);

    return () => observer.disconnect();
  }, [shouldFetch]);

  useEffect(() => {
    if (!shouldFetch) return;
    let cancelled = false;
    setLoading(true);

    fetch("/api/public/recent-buyers")
      .then((res) => (res.ok ? res.json() : { items: [], totalOrders: 0 }))
      .then((data: { items?: RecentBuyer[]; totalOrders?: number }) => {
        if (cancelled) return;
        setItems(Array.isArray(data.items) ? data.items : []);
        setTotalOrders(Number(data.totalOrders ?? 0));
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [shouldFetch]);

  // Nếu đã tải xong mà chưa có đơn hàng nào thì ẩn mục này
  if (shouldFetch && !loading && items.length === 0) {
    return null;
  }

  return (
    <section ref={sectionRef} className="container py-12 sm:py-16">
      <SectionHeader
        align="center"
        eyebrow="Khách hàng thực tế"
        title="Khách hàng vừa mua máy"
      />
      <div className="-mt-3 mb-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <ShieldCheck className="h-4 w-4 text-emerald-500" />
        <span>
          Dữ liệu đơn hàng thực tế
          {totalOrders > 0 ? (
            <>
              {" "}
              · <strong className="font-semibold text-foreground">{totalOrders.toLocaleString("vi-VN")}+</strong> lượt mua thành công
            </>
          ) : null}
        </span>
      </div>

      {!shouldFetch || loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-xl border bg-muted/50" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {items.map((item, i) => (
            <Reveal key={item.id} variant="fade-up" delay={i * 70} threshold={0.05}>
              <div className="flex h-full flex-col rounded-xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:shadow-md sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3 w-3" />
                    Đã mua máy
                  </span>
                  {item.purchasedAt ? (
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {fmtDate(item.purchasedAt)}
                    </span>
                  ) : null}
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {item.initials}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {item.customerName}
                    </p>
                    {item.maskedPhone ? (
                      <p className="mt-0.5 flex items-center gap-1 font-mono text-xs text-muted-foreground">
                        <Phone className="h-3 w-3 shrink-0" />
                        {item.maskedPhone}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="mt-auto pt-4">
                  <div className="border-t pt-3">
                    <p className="mb-1 flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      <ShoppingBag className="h-3 w-3" />
                      Sản phẩm đã chọn
                    </p>
                    {item.productSlug ? (
                      <Link
                        href={`/products/${item.productSlug}`}
                        className="line-clamp-2 text-xs font-semibold text-foreground transition-colors hover:text-primary"
                      >
                        {item.productName}
                      </Link>
                    ) : (
                      <p className="line-clamp-2 text-xs font-semibold text-foreground">
                        {item.productName}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      )}
    </section>
  );
}
