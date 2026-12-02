import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function maskPhone(raw: string | null | undefined): string {
  const s = (raw ?? "").replace(/\s+/g, "").trim();
  if (!s) return "";
  if (s.length <= 6) {
    return s.slice(0, 2) + "***" + s.slice(-1);
  }
  return s.slice(0, 3) + "****" + s.slice(-3);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "KH";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export async function GET() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const supabase = createAdminClient() as any;

    const { data: orders, count, error } = await supabase
      .from("orders")
      .select(
        `
        id,
        created_at,
        status,
        customer:customers ( id, full_name, phone ),
        order_items (
          id,
          product_variant:product_variants (
            id,
            name,
            product:products ( id, name, slug )
          )
        )
      `,
        { count: "exact" },
      )
      .neq("status", "cancelled")
      .not("customer_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(12);

    if (error) throw error;

    type OrderRow = {
      id: string;
      created_at: string | null;
      customer: { id: string; full_name: string | null; phone: string | null } | null;
      order_items: Array<{
        id: string;
        product_variant: {
          id: string;
          name: string | null;
          product: { id: string; name: string | null; slug: string | null } | null;
        } | null;
      }> | null;
    };

    const items: Array<{
      id: string;
      customerName: string;
      maskedPhone: string;
      initials: string;
      productName: string;
      productSlug: string | null;
      purchasedAt: string | null;
    }> = [];

    for (const o of (orders ?? []) as OrderRow[]) {
      const custName = o.customer?.full_name?.trim();
      const maskedPhone = maskPhone(o.customer?.phone);
      const firstItem = (o.order_items ?? []).find((it) => it.product_variant?.product?.name);
      const productName = firstItem?.product_variant?.product?.name?.trim();
      const productSlug = firstItem?.product_variant?.product?.slug ?? null;

      if (!custName || !productName) continue;

      items.push({
        id: o.id,
        customerName: custName,
        maskedPhone,
        initials: getInitials(custName),
        productName,
        productSlug,
        purchasedAt: o.created_at,
      });

      if (items.length >= 4) break;
    }

    return NextResponse.json(
      { items, totalOrders: count ?? items.length },
      {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
        },
      },
    );
  } catch (err) {
    console.error("[recent-buyers]", err);
    return NextResponse.json({ items: [], totalOrders: 0 }, { status: 200 });
  }
}
