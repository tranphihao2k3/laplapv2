/**
 * Excel export cho báo cáo doanh thu.
 * GET /api/v1/exports/revenue?from=...&to=...&shop_id=...&channel=...
 */
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/api/guard";
import { excelResponse, buildWorkbook, type ExcelColumn } from "@/lib/excel/server";
import { parseFilters, fetchAll, type ReportFilters } from "@/lib/reports/query";

type OrderRow = {
  id: string;
  order_number: string;
  status: string | null;
  payment_status: string | null;
  channel: string | null;
  subtotal: number | null;
  discount_amount: number | null;
  total_amount: number | null;
  created_at: string | null;
  shop_id: string | null;
  customer_id: string | null;
};

type OrderItemJoin = {
  order_id: string | null;
  quantity: number | null;
  product_snapshot: { name?: string; variant_name?: string; cost_price?: number } | null;
  product_variant: {
    id: string;
    name: string | null;
    cost_price: number | null;
    product: { id: string; name: string | null } | null;
  } | null;
};

type ExportRow = {
  stt: number;
  order_number: string;
  created_at: string;
  product_names: string;
  total_qty: number;
  customer_name: string;
  customer_phone: string;
  total_amount: number;
  cost_total: number;
  profit: number;
  discount_amount: number;
  payment_status: string;
  status: string;
};

const COLUMNS: ExcelColumn<ExportRow>[] = [
  { header: "STT", key: "stt", width: 7 },
  { header: "Mã đơn", key: "order_number", width: 18 },
  { header: "Ngày mua", key: "created_at", width: 14 },
  { header: "Tên máy mua", key: "product_names", width: 38 },
  { header: "SL", key: "total_qty", width: 8 },
  { header: "Tên khách", key: "customer_name", width: 24 },
  { header: "SĐT khách", key: "customer_phone", width: 15 },
  { header: "Số tiền", key: "total_amount", width: 16, format: "money" },
  { header: "Giá vốn", key: "cost_total", width: 16, format: "money" },
  { header: "Lời (Lợi nhuận)", key: "profit", width: 16, format: "money" },
  { header: "Giảm giá", key: "discount_amount", width: 14, format: "money" },
  { header: "Thanh toán", key: "payment_status", width: 15 },
  { header: "Trạng thái", key: "status", width: 14 },
];

const STATUS_LABEL: Record<string, string> = {
  draft: "Nháp",
  pending: "Chờ xử lý",
  confirmed: "Đã xác nhận",
  processing: "Đang xử lý",
  shipping: "Đang giao",
  fulfilled: "Đã giao",
  completed: "Hoàn tất",
  cancelled: "Đã huỷ",
};

const PAYMENT_LABEL: Record<string, string> = {
  unpaid: "Chưa thanh toán",
  partial: "Một phần",
  paid: "Đã thanh toán",
  refunded: "Đã hoàn tiền",
};

function formatDateDDMMYY(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
    });
  } catch {
    return iso;
  }
}

export async function GET(req: NextRequest) {
  await requireUser();
  const filters: ReportFilters = parseFilters(req.nextUrl.searchParams);
  const supabase = await createClient();

  const orders = await fetchAll<OrderRow>(
    "orders",
    "id, order_number, status, payment_status, channel, subtotal, discount_amount, total_amount, created_at, shop_id, customer_id",
    filters,
    { hardLimit: 50_000 },
  );

  const orderIds = orders.map((o) => o.id);
  const customerIds = Array.from(new Set(orders.map((o) => o.customer_id).filter((x): x is string => !!x)));

  const customersRes =
    customerIds.length > 0
      ? await supabase.from("customers").select("id, full_name, phone").in("id", customerIds)
      : { data: [] as { id: string; full_name: string | null; phone: string | null }[] };

  // Fetch order_items theo lô 200 đơn để lấy tên máy mua + giá vốn
  const itemsByOrder = new Map<string, OrderItemJoin[]>();
  const CHUNK = 200;
  for (let i = 0; i < orderIds.length; i += CHUNK) {
    const slice = orderIds.slice(i, i + CHUNK);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: oiRows } = await (supabase as any)
      .from("order_items")
      .select(
        "order_id, quantity, product_snapshot, product_variant:product_variants(id, name, cost_price, product:products(id, name))",
      )
      .in("order_id", slice);
    for (const row of (oiRows ?? []) as OrderItemJoin[]) {
      if (!row.order_id) continue;
      const list = itemsByOrder.get(row.order_id) ?? [];
      list.push(row);
      itemsByOrder.set(row.order_id, list);
    }
  }

  const customerMap = new Map(((customersRes.data ?? []) as { id: string; full_name: string | null; phone: string | null }[]).map((c) => [c.id, c]));

  const detailRows: ExportRow[] = orders.map((o, idx) => {
    const c = o.customer_id ? customerMap.get(o.customer_id) : null;
    const orderItems = itemsByOrder.get(o.id) ?? [];

    let totalQty = 0;
    let costTotal = 0;
    const names: string[] = [];

    for (const it of orderItems) {
      const qty = Math.max(0, Number(it.quantity ?? 1));
      totalQty += qty;

      const baseName =
        it.product_variant?.product?.name?.trim() ||
        it.product_snapshot?.name?.trim() ||
        "Sản phẩm";
      const variantName =
        it.product_variant?.name?.trim() ||
        it.product_snapshot?.variant_name?.trim() ||
        "";
      const label = variantName && variantName.toLowerCase() !== "mặc định"
        ? `${baseName} (${variantName})`
        : baseName;
      names.push(qty > 1 ? `${label} x${qty}` : label);

      const unitCost = Number(
        it.product_variant?.cost_price ?? it.product_snapshot?.cost_price ?? 0,
      );
      costTotal += unitCost * qty;
    }

    const totalAmount = Number(o.total_amount ?? 0);
    const profit = totalAmount - costTotal;

    return {
      stt: idx + 1,
      order_number: o.order_number,
      created_at: formatDateDDMMYY(o.created_at),
      product_names: names.join("; "),
      total_qty: totalQty,
      customer_name: c?.full_name ?? "",
      customer_phone: c?.phone ?? "",
      total_amount: totalAmount,
      cost_total: costTotal,
      profit,
      discount_amount: Number(o.discount_amount ?? 0),
      payment_status: PAYMENT_LABEL[o.payment_status ?? ""] ?? o.payment_status ?? "",
      status: STATUS_LABEL[o.status ?? ""] ?? o.status ?? "",
    };
  });

  // Summary
  const completed = detailRows.filter((r) => r.status === "Hoàn tất" || r.status === "Đã giao");
  const cancelled = detailRows.filter((r) => r.status === "Đã huỷ");
  const totalRevenue = completed.reduce((s, r) => s + r.total_amount, 0);
  const totalCost = completed.reduce((s, r) => s + r.cost_total, 0);
  const totalProfit = totalRevenue - totalCost;
  const totalDiscount = detailRows.reduce((s, r) => s + r.discount_amount, 0);

  const buf = await buildWorkbook({
    fileName: "bao-cao-doanh-thu",
    summarySheet: {
      title: "Tổng quan",
      rows: [
        ["Tổng đơn hàng", detailRows.length],
        ["Đơn hoàn tất", completed.length],
        ["Đơn huỷ", cancelled.length],
        ["Tỉ lệ hoàn tất (%)", detailRows.length > 0 ? (completed.length / detailRows.length) * 100 : 0],
        ["Tổng doanh thu (VNĐ)", totalRevenue],
        ["Tổng giá vốn (VNĐ)", totalCost],
        ["Tổng lợi nhuận gộp (VNĐ)", totalProfit],
        ["Tổng giảm giá (VNĐ)", totalDiscount],
        ["AOV — Giá trị đơn TB (VNĐ)", completed.length > 0 ? Math.round(totalRevenue / completed.length) : 0],
      ],
    },
    detailSheet: {
      title: "Chi tiết đơn hàng",
      columns: COLUMNS,
      rows: detailRows,
    },
  });

  const today = new Date().toISOString().slice(0, 10);
  return excelResponse(buf, `bao-cao-doanh-thu-${today}.xlsx`);
}
