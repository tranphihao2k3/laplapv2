/**
 * Excel export cho báo cáo doanh thu — đầy đủ phục vụ báo cáo thuế (HKD & DN).
 * GET /api/v1/exports/revenue?from=...&to=...&shop_id=...&channel=...
 *
 * Gồm 5 sheet:
 *  1. Tổng hợp thuế          — Thông tin đơn vị/MST, tổng hợp doanh thu/giá vốn/lợi nhuận,
 *                              bảng ước tính thuế HKD (1% GTGT + 0.5% TNCN) & VAT 8%/10%,
 *                              phân bổ theo phương thức thanh toán & kênh bán, khung ký tên.
 *  2. Sổ doanh thu theo ngày — Tổng hợp từng ngày (tiền mặt vs chuyển khoản/thẻ, dòng SUM).
 *  3. Bảng kê đơn hàng       — Chi tiết từng đơn hàng/chứng từ + mã giao dịch + SUMIFS hoàn tất.
 *  4. Chi tiết hàng hóa      — Từng dòng mặt hàng bán ra (SKU, SL, đơn giá, thành tiền, giá vốn).
 *  5. Chi tiết thanh toán    — Đối chiếu dòng tiền & sao kê ngân hàng theo phương thức thanh toán.
 */
import { NextRequest } from "next/server";
import ExcelJS from "exceljs";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/api/guard";
import { excelResponse } from "@/lib/excel/server";
import { parseFilters, fetchAll, type ReportFilters } from "@/lib/reports/query";
import { getStoreInfo } from "@/lib/store-info";

type OrderRow = {
  id: string;
  order_number: string;
  status: string | null;
  payment_status: string | null;
  channel: string | null;
  subtotal: number | null;
  discount_amount: number | null;
  total_amount: number | null;
  note: string | null;
  created_at: string | null;
  shop_id: string | null;
  customer_id: string | null;
};

type OrderItemJoin = {
  order_id: string | null;
  quantity: number | null;
  unit_price: number | null;
  total_price: number | null;
  product_snapshot: {
    name?: string;
    variant_name?: string;
    sku?: string;
    cost_price?: number;
  } | null;
  product_variant: {
    id: string;
    name: string | null;
    sku: string | null;
    cost_price: number | null;
    product: { id: string; name: string | null } | null;
  } | null;
};

type PaymentRow = {
  id: string;
  order_id: string | null;
  method: string | null;
  amount: number | null;
  status: string | null;
  transaction_code: string | null;
  paid_at: string | null;
};

type ReturnRow = {
  id: string;
  order_id: string;
  refund_amount: number | null;
  status: string;
  refund_status: string | null;
};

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

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  unpaid: "Chưa thanh toán",
  partial: "Một phần",
  paid: "Đã thanh toán",
  refunded: "Đã hoàn tiền",
  completed: "Thành công",
  pending: "Chờ xử lý",
  failed: "Thất bại",
};

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  cash: "Tiền mặt",
  transfer: "Chuyển khoản",
  card: "Quẹt thẻ",
  ewallet: "Ví điện tử",
  cod: "COD",
  credit: "Công nợ",
};

const CHANNEL_LABEL: Record<string, string> = {
  pos: "POS (Tại quầy)",
  in_store: "Tại quầy",
  online: "Online (Website)",
  phone: "Điện thoại",
};

const COMPLETED_STATUSES = new Set(["completed", "fulfilled"]);

const MONEY_FMT = "#,##0";
const PCT_FMT = "0.00%";

const HEADER_FILL: ExcelJS.FillPattern = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF1E3A8A" },
};
const SUBHEADER_FILL: ExcelJS.FillPattern = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFEFF6FF" },
};
const TOTAL_FILL: ExcelJS.FillPattern = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFFEF3C7" },
};
const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFD1D5DB" } },
  bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
  left: { style: "thin", color: { argb: "FFD1D5DB" } },
  right: { style: "thin", color: { argb: "FFD1D5DB" } },
};

function vnDateKey(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  // yyyy-mm-dd theo giờ VN
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value ?? "";
  const m = parts.find((p) => p.type === "month")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  return `${y}-${m}-${day}`;
}

function vnDateStr(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function vnTimeStr(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function styleTableHeader(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10.5 };
  row.fill = HEADER_FILL;
  row.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  row.height = 26;
  row.eachCell((cell) => {
    cell.border = THIN_BORDER;
  });
}

function styleTotalRow(row: ExcelJS.Row) {
  row.font = { bold: true, size: 10.5 };
  row.fill = TOTAL_FILL;
  row.height = 24;
  row.eachCell((cell) => {
    cell.border = {
      top: { style: "medium", color: { argb: "FF1E3A8A" } },
      bottom: { style: "double", color: { argb: "FF1E3A8A" } },
      left: { style: "thin", color: { argb: "FFD1D5DB" } },
      right: { style: "thin", color: { argb: "FFD1D5DB" } },
    };
  });
}

function applyDataBorders(ws: ExcelJS.Worksheet, fromRow: number, toRow: number) {
  for (let r = fromRow; r <= toRow; r++) {
    const row = ws.getRow(r);
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.border = THIN_BORDER;
      cell.alignment = { vertical: "middle", ...(cell.alignment ?? {}) };
    });
  }
}

export async function GET(req: NextRequest) {
  await requireUser();
  const filters: ReportFilters = parseFilters(req.nextUrl.searchParams);
  const supabase = await createClient();

  const [store, orders] = await Promise.all([
    getStoreInfo().catch(() => null),
    fetchAll<OrderRow>(
      "orders",
      "id, order_number, status, payment_status, channel, subtotal, discount_amount, total_amount, note, created_at, shop_id, customer_id",
      filters,
      { hardLimit: 50_000 },
    ),
  ]);

  const orderIds = orders.map((o) => o.id);
  const customerIds = Array.from(
    new Set(orders.map((o) => o.customer_id).filter((x): x is string => !!x)),
  );

  // Tải customers, order_items, payments, return_orders song song theo lô
  const CHUNK = 200;
  const customersRes =
    customerIds.length > 0
      ? await supabase.from("customers").select("id, full_name, phone").in("id", customerIds)
      : { data: [] as { id: string; full_name: string | null; phone: string | null }[] };

  const itemsByOrder = new Map<string, OrderItemJoin[]>();
  const paymentsByOrder = new Map<string, PaymentRow[]>();
  const returnsByOrder = new Map<string, ReturnRow[]>();

  for (let i = 0; i < orderIds.length; i += CHUNK) {
    const slice = orderIds.slice(i, i + CHUNK);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sb = supabase as any;
    const [oiRes, payRes, retRes] = await Promise.all([
      sb
        .from("order_items")
        .select(
          "order_id, quantity, unit_price, total_price, product_snapshot, product_variant:product_variants(id, name, sku, cost_price, product:products(id, name))",
        )
        .in("order_id", slice),
      sb
        .from("payments")
        .select("id, order_id, method, amount, status, transaction_code, paid_at")
        .in("order_id", slice),
      sb
        .from("return_orders")
        .select("id, order_id, refund_amount, status, refund_status")
        .in("order_id", slice),
    ]);

    for (const row of (oiRes.data ?? []) as OrderItemJoin[]) {
      if (!row.order_id) continue;
      const list = itemsByOrder.get(row.order_id) ?? [];
      list.push(row);
      itemsByOrder.set(row.order_id, list);
    }
    for (const row of (payRes.data ?? []) as PaymentRow[]) {
      if (!row.order_id) continue;
      const list = paymentsByOrder.get(row.order_id) ?? [];
      list.push(row);
      paymentsByOrder.set(row.order_id, list);
    }
    for (const row of (retRes.data ?? []) as ReturnRow[]) {
      if (!row.order_id) continue;
      const list = returnsByOrder.get(row.order_id) ?? [];
      list.push(row);
      returnsByOrder.set(row.order_id, list);
    }
  }

  const customerMap = new Map(
    ((customersRes.data ?? []) as { id: string; full_name: string | null; phone: string | null }[]).map(
      (c) => [c.id, c],
    ),
  );

  // Sắp xếp đơn theo ngày tăng dần (chuẩn sổ kế toán / bảng kê thuế)
  const sortedOrders = [...orders].sort(
    (a, b) => new Date(a.created_at ?? 0).getTime() - new Date(b.created_at ?? 0).getTime(),
  );

  // ============================================================
  //  TỔNG HỢP DỮ LIỆU
  // ============================================================
  type DailyBucket = {
    dateKey: string;
    dateLabel: string;
    completedCount: number;
    cancelledCount: number;
    subtotal: number;
    discount: number;
    revenue: number;
    cost: number;
    profit: number;
    cash: number;
    transfer: number;
    otherPay: number;
  };

  const dailyMap = new Map<string, DailyBucket>();
  const paymentMethodAgg = new Map<string, { count: number; amount: number }>();
  const channelAgg = new Map<string, { count: number; revenue: number }>();

  let completedCount = 0;
  let cancelledCount = 0;
  let processingCount = 0;
  let completedSubtotal = 0;
  let completedDiscount = 0;
  let completedRevenue = 0;
  let completedCost = 0;
  let totalRefund = 0;

  type OrderExportRow = {
    stt: number;
    date: string;
    time: string;
    order_number: string;
    channel: string;
    customer_name: string;
    customer_phone: string;
    product_names: string;
    total_qty: number;
    subtotal: number;
    discount_amount: number;
    total_amount: number;
    cost_total: number;
    profit: number;
    payment_method: string;
    transaction_code: string;
    payment_status: string;
    status: string;
    note: string;
  };

  type ItemExportRow = {
    stt: number;
    date: string;
    order_number: string;
    sku: string;
    product_name: string;
    variant_name: string;
    unit: string;
    quantity: number;
    unit_price: number;
    total_price: number;
    unit_cost: number;
    cost_total: number;
    profit: number;
    status: string;
  };

  type PaymentExportRow = {
    stt: number;
    paid_at: string;
    order_number: string;
    customer_name: string;
    customer_phone: string;
    method: string;
    transaction_code: string;
    amount: number;
    status: string;
  };

  const orderRows: OrderExportRow[] = [];
  const itemRows: ItemExportRow[] = [];
  const paymentRows: PaymentExportRow[] = [];

  sortedOrders.forEach((o, idx) => {
    const c = o.customer_id ? customerMap.get(o.customer_id) : null;
    const orderItems = itemsByOrder.get(o.id) ?? [];
    const orderPays = paymentsByOrder.get(o.id) ?? [];
    const orderRets = returnsByOrder.get(o.id) ?? [];

    const isCompleted = COMPLETED_STATUSES.has(o.status ?? "");
    const isCancelled = o.status === "cancelled";
    if (isCompleted) completedCount += 1;
    else if (isCancelled) cancelledCount += 1;
    else processingCount += 1;

    const statusLabel = STATUS_LABEL[o.status ?? ""] ?? o.status ?? "";
    const channelLabel = CHANNEL_LABEL[o.channel ?? ""] ?? o.channel ?? "Khác";
    const dateStr = vnDateStr(o.created_at);
    const timeStr = vnTimeStr(o.created_at);
    const dateKey = vnDateKey(o.created_at) || "khac";

    let totalQty = 0;
    let costTotal = 0;
    const names: string[] = [];

    for (const it of orderItems) {
      const qty = Math.max(0, Number(it.quantity ?? 1));
      totalQty += qty;

      const baseName =
        it.product_variant?.product?.name?.trim() ||
        it.product_snapshot?.name?.trim() ||
        "Sản phẩm / Dịch vụ";
      const variantName =
        it.product_variant?.name?.trim() ||
        it.product_snapshot?.variant_name?.trim() ||
        "";
      const sku = it.product_variant?.sku?.trim() || it.product_snapshot?.sku?.trim() || "";
      const label =
        variantName && variantName.toLowerCase() !== "mặc định"
          ? `${baseName} (${variantName})`
          : baseName;
      names.push(qty > 1 ? `${label} x${qty}` : label);

      const unitPrice = Number(it.unit_price ?? 0);
      const lineTotal = Number(it.total_price ?? unitPrice * qty);
      const unitCost = Number(
        it.product_variant?.cost_price ?? it.product_snapshot?.cost_price ?? 0,
      );
      const lineCost = unitCost * qty;
      costTotal += lineCost;

      itemRows.push({
        stt: itemRows.length + 1,
        date: dateStr,
        order_number: o.order_number,
        sku,
        product_name: baseName,
        variant_name: variantName && variantName.toLowerCase() !== "mặc định" ? variantName : "",
        unit: "Cái",
        quantity: qty,
        unit_price: unitPrice,
        total_price: lineTotal,
        unit_cost: unitCost,
        cost_total: lineCost,
        profit: lineTotal - lineCost,
        status: statusLabel,
      });
    }

    const totalAmount = Number(o.total_amount ?? 0);
    const discountAmount = Number(o.discount_amount ?? 0);
    const subtotal = Number(o.subtotal ?? totalAmount + discountAmount);
    const profit = totalAmount - costTotal;

    const methodLabels = Array.from(
      new Set(
        orderPays
          .map((p) => PAYMENT_METHOD_LABEL[p.method ?? ""] ?? p.method ?? "")
          .filter(Boolean),
      ),
    );
    const txCodes = orderPays
      .map((p) => p.transaction_code?.trim())
      .filter((x): x is string => Boolean(x));

    for (const p of orderPays) {
      const mLabel = PAYMENT_METHOD_LABEL[p.method ?? ""] ?? p.method ?? "Khác";
      const pAmount = Number(p.amount ?? 0);
      paymentRows.push({
        stt: paymentRows.length + 1,
        paid_at: p.paid_at ? `${vnDateStr(p.paid_at)} ${vnTimeStr(p.paid_at)}` : `${dateStr} ${timeStr}`,
        order_number: o.order_number,
        customer_name: c?.full_name ?? "Khách lẻ",
        customer_phone: c?.phone ?? "",
        method: mLabel,
        transaction_code: p.transaction_code ?? "",
        amount: pAmount,
        status: PAYMENT_STATUS_LABEL[p.status ?? ""] ?? p.status ?? "",
      });

      if (isCompleted && p.status !== "refunded" && p.status !== "failed") {
        const cur = paymentMethodAgg.get(mLabel) ?? { count: 0, amount: 0 };
        cur.count += 1;
        cur.amount += pAmount;
        paymentMethodAgg.set(mLabel, cur);
      }
    }

    // Hoàn tiền từ phiếu đổi trả (nếu có)
    for (const r of orderRets) {
      if (r.status === "completed" || r.refund_status === "refunded") {
        totalRefund += Number(r.refund_amount ?? 0);
      }
    }

    // Cộng dồn theo ngày
    const bucket = dailyMap.get(dateKey) ?? {
      dateKey,
      dateLabel: dateStr,
      completedCount: 0,
      cancelledCount: 0,
      subtotal: 0,
      discount: 0,
      revenue: 0,
      cost: 0,
      profit: 0,
      cash: 0,
      transfer: 0,
      otherPay: 0,
    };

    if (isCompleted) {
      completedSubtotal += subtotal;
      completedDiscount += discountAmount;
      completedRevenue += totalAmount;
      completedCost += costTotal;

      bucket.completedCount += 1;
      bucket.subtotal += subtotal;
      bucket.discount += discountAmount;
      bucket.revenue += totalAmount;
      bucket.cost += costTotal;
      bucket.profit += profit;

      if (orderPays.length > 0) {
        for (const p of orderPays) {
          if (p.status === "refunded" || p.status === "failed") continue;
          const amt = Number(p.amount ?? 0);
          if (p.method === "cash") bucket.cash += amt;
          else if (p.method === "transfer") bucket.transfer += amt;
          else bucket.otherPay += amt;
        }
      } else {
        bucket.otherPay += totalAmount;
      }

      const ch = channelAgg.get(channelLabel) ?? { count: 0, revenue: 0 };
      ch.count += 1;
      ch.revenue += totalAmount;
      channelAgg.set(channelLabel, ch);
    } else if (isCancelled) {
      bucket.cancelledCount += 1;
    }

    dailyMap.set(dateKey, bucket);

    orderRows.push({
      stt: idx + 1,
      date: dateStr,
      time: timeStr,
      order_number: o.order_number,
      channel: channelLabel,
      customer_name: c?.full_name ?? "Khách lẻ",
      customer_phone: c?.phone ?? "",
      product_names: names.join("; "),
      total_qty: totalQty,
      subtotal,
      discount_amount: discountAmount,
      total_amount: totalAmount,
      cost_total: costTotal,
      profit,
      payment_method: methodLabels.join(", "),
      transaction_code: txCodes.join(", "),
      payment_status: PAYMENT_STATUS_LABEL[o.payment_status ?? ""] ?? o.payment_status ?? "",
      status: statusLabel,
      note: o.note ?? "",
    });
  });

  const dailyRows = [...dailyMap.values()].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const netRevenueAfterRefund = Math.max(0, completedRevenue - totalRefund);
  const completedProfit = completedRevenue - completedCost;

  // ============================================================
  //  BUILD WORKBOOK (5 SHEETS)
  // ============================================================
  const wb = new ExcelJS.Workbook();
  const bizName = store?.legal?.business_name || store?.name || "LAPLAP LAPTOP";
  const taxId = store?.legal?.tax_id || "";
  const address = store?.address || "";
  const phone = store?.phone || "";
  const periodLabel = `${filters.from ? vnDateStr(filters.from) : "Đầu kỳ"} — ${filters.to ? vnDateStr(filters.to) : vnDateStr(new Date().toISOString())}`;
  const nowStr = `${vnDateStr(new Date().toISOString())} ${vnTimeStr(new Date().toISOString())}`;

  wb.creator = bizName;
  wb.lastModifiedBy = bizName;
  wb.created = new Date();
  wb.modified = new Date();

  // ------------------------------------------------------------
  //  SHEET 1: TỔNG HỢP THUẾ
  // ------------------------------------------------------------
  const s1 = wb.addWorksheet("Tổng hợp thuế", {
    properties: { tabColor: { argb: "FF1E3A8A" } },
    pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  s1.columns = [
    { width: 42 },
    { width: 22 },
    { width: 16 },
    { width: 32 },
  ];

  // Thông tin đơn vị
  s1.mergeCells("A1:D1");
  s1.getCell("A1").value = bizName.toUpperCase();
  s1.getCell("A1").font = { bold: true, size: 13, color: { argb: "FF1E3A8A" } };

  s1.mergeCells("A2:D2");
  s1.getCell("A2").value = `Mã số thuế (MST): ${taxId || "(chưa cập nhật trong Cài đặt)"}   |   SĐT: ${phone}`;
  s1.getCell("A2").font = { size: 10 };

  s1.mergeCells("A3:D3");
  s1.getCell("A3").value = `Địa chỉ: ${address}`;
  s1.getCell("A3").font = { size: 10 };

  s1.mergeCells("A5:D5");
  s1.getCell("A5").value = "BÁO CÁO TỔNG HỢP DOANH THU PHỤC VỤ KÊ KHAI THUẾ";
  s1.getCell("A5").font = { bold: true, size: 14 };
  s1.getCell("A5").alignment = { horizontal: "center" };

  s1.mergeCells("A6:D6");
  s1.getCell("A6").value = `Kỳ báo cáo: ${periodLabel}   •   Ngày xuất: ${nowStr}`;
  s1.getCell("A6").font = { italic: true, size: 10, color: { argb: "FF4B5563" } };
  s1.getCell("A6").alignment = { horizontal: "center" };

  // Bảng 1: Tổng hợp doanh thu
  let curRow = 8;
  s1.mergeCells(`A${curRow}:D${curRow}`);
  s1.getCell(`A${curRow}`).value = "I. TỔNG HỢP DOANH THU & KẾT QUẢ KINH DOANH TRONG KỲ";
  s1.getCell(`A${curRow}`).font = { bold: true, size: 11, color: { argb: "FF1E3A8A" } };
  s1.getCell(`A${curRow}`).fill = SUBHEADER_FILL;
  curRow++;

  const h1 = s1.getRow(curRow);
  h1.values = ["Chỉ tiêu", "Giá trị", "Đơn vị", "Ghi chú"];
  styleTableHeader(h1);
  curRow++;

  const summaryStart = curRow;
  const addSummaryRow = (
    label: string,
    value: number | { formula: string; result?: number },
    unit: string,
    note: string,
    fmt: string = MONEY_FMT,
    bold = false,
  ) => {
    const r = s1.getRow(curRow);
    r.values = [label, value, unit, note];
    r.getCell(2).numFmt = fmt;
    r.getCell(2).alignment = { horizontal: "right" };
    r.getCell(3).alignment = { horizontal: "center" };
    if (bold) r.font = { bold: true };
    curRow++;
    return curRow - 1;
  };

  addSummaryRow("Tổng số đơn phát sinh", sortedOrders.length, "Đơn", "Bao gồm tất cả trạng thái");
  addSummaryRow("Số đơn hoàn tất / đã giao (tính doanh thu)", completedCount, "Đơn", "Cơ sở ghi nhận doanh thu thuế");
  addSummaryRow("Số đơn đang xử lý / chờ thanh toán", processingCount, "Đơn", "Chưa tính vào doanh thu kỳ này");
  addSummaryRow("Số đơn đã huỷ", cancelledCount, "Đơn", "Loại trừ khỏi doanh thu");
  addSummaryRow("Doanh thu gộp (trước giảm giá)", completedSubtotal, "VNĐ", "Tổng tiền hàng đơn hoàn tất");
  addSummaryRow("Tổng giảm giá / chiết khấu", completedDiscount, "VNĐ", "Voucher & chiết khấu trực tiếp");
  const revRow = addSummaryRow("DOANH THU THUẦN BÁN HÀNG (CHỊU THUẾ)", completedRevenue, "VNĐ", "Tổng thanh toán đơn hoàn tất", MONEY_FMT, true);
  const refRow = addSummaryRow("Giảm trừ do hoàn / trả hàng", totalRefund, "VNĐ", "Phiếu trả hàng đã hoàn tiền");
  const netRow = addSummaryRow(
    "DOANH THU THỰC THU SAU HOÀN TRẢ",
    { formula: `MAX(0,B${revRow}-B${refRow})`, result: netRevenueAfterRefund },
    "VNĐ",
    "Cơ sở tính thuế ròng",
    MONEY_FMT,
    true,
  );
  const costRow = addSummaryRow("Tổng giá vốn hàng bán (COGS)", completedCost, "VNĐ", "Tính theo giá nhập sản phẩm");
  const profitRow = addSummaryRow(
    "Lợi nhuận gộp",
    { formula: `B${netRow}-B${costRow}`, result: netRevenueAfterRefund - completedCost },
    "VNĐ",
    "Doanh thu thực thu - Giá vốn",
    MONEY_FMT,
    true,
  );
  addSummaryRow(
    "Biên lợi nhuận gộp",
    {
      formula: `IF(B${netRow}>0,B${profitRow}/B${netRow},0)`,
      result: netRevenueAfterRefund > 0 ? completedProfit / netRevenueAfterRefund : 0,
    },
    "%",
    "Lợi nhuận gộp / Doanh thu thực thu",
    PCT_FMT,
  );
  applyDataBorders(s1, summaryStart, curRow - 1);

  // Bảng 2: Ước tính nghĩa vụ thuế (công thức Excel động)
  curRow += 1;
  s1.mergeCells(`A${curRow}:D${curRow}`);
  s1.getCell(`A${curRow}`).value = "II. BẢNG THAM KHẢO TÍNH THUẾ (CÔNG THỨC ĐỘNG — CÓ THỂ SỬA THUẾ SUẤT)";
  s1.getCell(`A${curRow}`).font = { bold: true, size: 11, color: { argb: "FF1E3A8A" } };
  s1.getCell(`A${curRow}`).fill = SUBHEADER_FILL;
  curRow++;

  const h2 = s1.getRow(curRow);
  h2.values = ["Sắc thuế / Phương pháp tính", "Số tiền thuế / Giá trị", "Thuế suất", "Căn cứ áp dụng"];
  styleTableHeader(h2);
  curRow++;

  const taxStart = curRow;
  const addTaxRow = (
    label: string,
    formula: string,
    result: number,
    rate: number | string,
    note: string,
    bold = false,
  ) => {
    const r = s1.getRow(curRow);
    r.values = [label, { formula, result }, rate, note];
    r.getCell(2).numFmt = MONEY_FMT;
    r.getCell(2).alignment = { horizontal: "right" };
    if (typeof rate === "number") {
      r.getCell(3).numFmt = PCT_FMT;
      r.getCell(3).alignment = { horizontal: "right" };
    } else {
      r.getCell(3).alignment = { horizontal: "center" };
    }
    if (bold) r.font = { bold: true };
    curRow++;
    return curRow - 1;
  };

  const hkdVatRow = addTaxRow(
    "1. Hộ KD — Thuế GTGT (bán lẻ hàng hóa)",
    `ROUND(B${netRow}*C${curRow},0)`,
    Math.round(netRevenueAfterRefund * 0.01),
    0.01,
    "TT 40/2021/TT-BTC (phân phối hàng hóa: 1%)",
  );
  const hkdPitRow = addTaxRow(
    "2. Hộ KD — Thuế TNCN (bán lẻ hàng hóa)",
    `ROUND(B${netRow}*C${curRow},0)`,
    Math.round(netRevenueAfterRefund * 0.005),
    0.005,
    "TT 40/2021/TT-BTC (phân phối hàng hóa: 0.5%)",
  );
  addTaxRow(
    "Tổng thuế Hộ kinh doanh ước tính (1 + 2)",
    `B${hkdVatRow}+B${hkdPitRow}`,
    Math.round(netRevenueAfterRefund * 0.015),
    0.015,
    "Lưu ý: dịch vụ sửa chữa riêng chịu 5% GTGT + 2% TNCN",
    true,
  );
  const dn8NetRow = addTaxRow(
    "3. DN kê khai VAT 8% — Doanh thu chưa thuế",
    `ROUND(B${netRow}/(1+C${curRow}),0)`,
    Math.round(netRevenueAfterRefund / 1.08),
    0.08,
    "Nếu giá bán đã bao gồm VAT 8%",
  );
  addTaxRow(
    "   Thuế GTGT đầu ra (8%)",
    `B${netRow}-B${dn8NetRow}`,
    netRevenueAfterRefund - Math.round(netRevenueAfterRefund / 1.08),
    0.08,
    "Doanh thu thực thu - Doanh thu chưa thuế 8%",
  );
  const dn10NetRow = addTaxRow(
    "4. DN kê khai VAT 10% — Doanh thu chưa thuế",
    `ROUND(B${netRow}/(1+C${curRow}),0)`,
    Math.round(netRevenueAfterRefund / 1.1),
    0.1,
    "Nếu giá bán đã bao gồm VAT 10%",
  );
  addTaxRow(
    "   Thuế GTGT đầu ra (10%)",
    `B${netRow}-B${dn10NetRow}`,
    netRevenueAfterRefund - Math.round(netRevenueAfterRefund / 1.1),
    0.1,
    "Doanh thu thực thu - Doanh thu chưa thuế 10%",
  );
  applyDataBorders(s1, taxStart, curRow - 1);

  // Bảng 3: Phân bổ theo phương thức thanh toán
  curRow += 1;
  s1.mergeCells(`A${curRow}:D${curRow}`);
  s1.getCell(`A${curRow}`).value = "III. ĐỐI CHIẾU DÒNG TIỀN THEO PHƯƠNG THỨC THANH TOÁN (ĐƠN HOÀN TẤT)";
  s1.getCell(`A${curRow}`).font = { bold: true, size: 11, color: { argb: "FF1E3A8A" } };
  s1.getCell(`A${curRow}`).fill = SUBHEADER_FILL;
  curRow++;

  const h3 = s1.getRow(curRow);
  h3.values = ["Phương thức thanh toán", "Tổng số tiền (VNĐ)", "Số giao dịch", "Ghi chú đối chiếu"];
  styleTableHeader(h3);
  curRow++;

  const payAggStart = curRow;
  const payEntries = [...paymentMethodAgg.entries()].sort((a, b) => b[1].amount - a[1].amount);
  if (payEntries.length === 0) {
    s1.getRow(curRow).values = ["(Chưa có bản ghi thanh toán chi tiết)", 0, 0, ""];
    curRow++;
  } else {
    for (const [method, stat] of payEntries) {
      const r = s1.getRow(curRow);
      r.values = [
        method,
        stat.amount,
        stat.count,
        method === "Chuyển khoản" ? "Đối chiếu sao kê ngân hàng" : "",
      ];
      r.getCell(2).numFmt = MONEY_FMT;
      r.getCell(2).alignment = { horizontal: "right" };
      r.getCell(3).numFmt = MONEY_FMT;
      r.getCell(3).alignment = { horizontal: "right" };
      curRow++;
    }
  }
  applyDataBorders(s1, payAggStart, curRow - 1);

  // Bảng 4: Phân bổ theo kênh bán
  curRow += 1;
  s1.mergeCells(`A${curRow}:D${curRow}`);
  s1.getCell(`A${curRow}`).value = "IV. PHÂN BỔ DOANH THU THEO KÊNH BÁN (ĐƠN HOÀN TẤT)";
  s1.getCell(`A${curRow}`).font = { bold: true, size: 11, color: { argb: "FF1E3A8A" } };
  s1.getCell(`A${curRow}`).fill = SUBHEADER_FILL;
  curRow++;

  const h4 = s1.getRow(curRow);
  h4.values = ["Kênh bán hàng", "Doanh thu (VNĐ)", "Số đơn", "Tỉ trọng"];
  styleTableHeader(h4);
  curRow++;

  const chStart = curRow;
  const chEntries = [...channelAgg.entries()].sort((a, b) => b[1].revenue - a[1].revenue);
  if (chEntries.length === 0) {
    s1.getRow(curRow).values = ["(Không có dữ liệu)", 0, 0, 0];
    curRow++;
  } else {
    for (const [ch, stat] of chEntries) {
      const r = s1.getRow(curRow);
      r.values = [
        ch,
        stat.revenue,
        stat.count,
        completedRevenue > 0 ? stat.revenue / completedRevenue : 0,
      ];
      r.getCell(2).numFmt = MONEY_FMT;
      r.getCell(2).alignment = { horizontal: "right" };
      r.getCell(3).numFmt = MONEY_FMT;
      r.getCell(3).alignment = { horizontal: "right" };
      r.getCell(4).numFmt = PCT_FMT;
      r.getCell(4).alignment = { horizontal: "right" };
      curRow++;
    }
  }
  applyDataBorders(s1, chStart, curRow - 1);

  // Khung ký tên
  curRow += 2;
  const signRow = s1.getRow(curRow);
  signRow.values = ["Người lập biểu", "Kế toán", "", "Đại diện pháp luật / Chủ hộ KD"];
  signRow.font = { bold: true };
  signRow.alignment = { horizontal: "center" };
  const signSub = s1.getRow(curRow + 1);
  signSub.values = ["(Ký, ghi rõ họ tên)", "(Ký, ghi rõ họ tên)", "", "(Ký, đóng dấu, ghi rõ họ tên)"];
  signSub.font = { italic: true, size: 9.5, color: { argb: "FF6B7280" } };
  signSub.alignment = { horizontal: "center" };

  // ------------------------------------------------------------
  //  SHEET 2: SỔ DOANH THU THEO NGÀY
  // ------------------------------------------------------------
  const s2 = wb.addWorksheet("Sổ doanh thu theo ngày", {
    properties: { tabColor: { argb: "FF0284C7" } },
  });
  s2.columns = [
    { header: "Ngày", key: "dateLabel", width: 14 },
    { header: "Đơn hoàn tất", key: "completedCount", width: 14 },
    { header: "Đơn huỷ", key: "cancelledCount", width: 11 },
    { header: "Tiền hàng (trước giảm)", key: "subtotal", width: 20 },
    { header: "Giảm giá", key: "discount", width: 16 },
    { header: "Doanh thu thuần", key: "revenue", width: 20 },
    { header: "Giá vốn", key: "cost", width: 18 },
    { header: "Lợi nhuận gộp", key: "profit", width: 18 },
    { header: "Thu tiền mặt", key: "cash", width: 18 },
    { header: "Thu chuyển khoản", key: "transfer", width: 18 },
    { header: "Thẻ / Ví / Khác", key: "otherPay", width: 18 },
  ];
  styleTableHeader(s2.getRow(1));
  s2.views = [{ state: "frozen", ySplit: 1 }];

  for (const d of dailyRows) {
    s2.addRow(d);
  }
  const s2LastData = dailyRows.length + 1;
  for (let colIdx = 2; colIdx <= 11; colIdx++) {
    s2.getColumn(colIdx).numFmt = MONEY_FMT;
    s2.getColumn(colIdx).alignment = { horizontal: "right" };
  }
  s2.getColumn(1).alignment = { horizontal: "center" };
  if (dailyRows.length > 0) {
    applyDataBorders(s2, 2, s2LastData);
    const tot = s2.addRow({
      dateLabel: "TỔNG CỘNG",
      completedCount: { formula: `SUM(B2:B${s2LastData})` },
      cancelledCount: { formula: `SUM(C2:C${s2LastData})` },
      subtotal: { formula: `SUM(D2:D${s2LastData})` },
      discount: { formula: `SUM(E2:E${s2LastData})` },
      revenue: { formula: `SUM(F2:F${s2LastData})` },
      cost: { formula: `SUM(G2:G${s2LastData})` },
      profit: { formula: `SUM(H2:H${s2LastData})` },
      cash: { formula: `SUM(I2:I${s2LastData})` },
      transfer: { formula: `SUM(J2:J${s2LastData})` },
      otherPay: { formula: `SUM(K2:K${s2LastData})` },
    });
    styleTotalRow(tot);
    s2.autoFilter = { from: { row: 1, column: 1 }, to: { row: s2LastData, column: 11 } };
  }

  // ------------------------------------------------------------
  //  SHEET 3: BẢNG KÊ ĐƠN HÀNG
  // ------------------------------------------------------------
  const s3 = wb.addWorksheet("Bảng kê đơn hàng", {
    properties: { tabColor: { argb: "FF10B981" } },
  });
  s3.columns = [
    { header: "STT", key: "stt", width: 6 },
    { header: "Ngày CT", key: "date", width: 13 },
    { header: "Giờ", key: "time", width: 8 },
    { header: "Số CT / Mã đơn", key: "order_number", width: 18 },
    { header: "Kênh bán", key: "channel", width: 16 },
    { header: "Tên khách hàng", key: "customer_name", width: 22 },
    { header: "SĐT khách", key: "customer_phone", width: 14 },
    { header: "Hàng hóa / Dịch vụ", key: "product_names", width: 38 },
    { header: "SL", key: "total_qty", width: 7 },
    { header: "Tiền hàng", key: "subtotal", width: 16 },
    { header: "Giảm giá", key: "discount_amount", width: 14 },
    { header: "Doanh thu thuần", key: "total_amount", width: 17 },
    { header: "Giá vốn", key: "cost_total", width: 16 },
    { header: "Lợi nhuận gộp", key: "profit", width: 16 },
    { header: "Hình thức TT", key: "payment_method", width: 16 },
    { header: "Mã GD ngân hàng", key: "transaction_code", width: 18 },
    { header: "Trạng thái TT", key: "payment_status", width: 15 },
    { header: "Trạng thái đơn", key: "status", width: 14 },
    { header: "Ghi chú", key: "note", width: 24 },
  ];
  styleTableHeader(s3.getRow(1));
  s3.views = [{ state: "frozen", ySplit: 1 }];

  for (const r of orderRows) {
    s3.addRow(r);
  }
  const s3LastData = orderRows.length + 1;
  s3.getColumn(1).alignment = { horizontal: "center" };
  s3.getColumn(2).alignment = { horizontal: "center" };
  s3.getColumn(3).alignment = { horizontal: "center" };
  s3.getColumn(8).alignment = { wrapText: true };
  for (const colIdx of [9, 10, 11, 12, 13, 14]) {
    s3.getColumn(colIdx).numFmt = MONEY_FMT;
    s3.getColumn(colIdx).alignment = { horizontal: "right" };
  }
  if (orderRows.length > 0) {
    applyDataBorders(s3, 2, s3LastData);
    const totAll = s3.addRow({
      date: "TỔNG HOÀN TẤT",
      total_qty: { formula: `SUMIFS(I2:I${s3LastData},R2:R${s3LastData},"Hoàn tất")+SUMIFS(I2:I${s3LastData},R2:R${s3LastData},"Đã giao")` },
      subtotal: { formula: `SUMIFS(J2:J${s3LastData},R2:R${s3LastData},"Hoàn tất")+SUMIFS(J2:J${s3LastData},R2:R${s3LastData},"Đã giao")` },
      discount_amount: { formula: `SUMIFS(K2:K${s3LastData},R2:R${s3LastData},"Hoàn tất")+SUMIFS(K2:K${s3LastData},R2:R${s3LastData},"Đã giao")` },
      total_amount: { formula: `SUMIFS(L2:L${s3LastData},R2:R${s3LastData},"Hoàn tất")+SUMIFS(L2:L${s3LastData},R2:R${s3LastData},"Đã giao")` },
      cost_total: { formula: `SUMIFS(M2:M${s3LastData},R2:R${s3LastData},"Hoàn tất")+SUMIFS(M2:M${s3LastData},R2:R${s3LastData},"Đã giao")` },
      profit: { formula: `SUMIFS(N2:N${s3LastData},R2:R${s3LastData},"Hoàn tất")+SUMIFS(N2:N${s3LastData},R2:R${s3LastData},"Đã giao")` },
    });
    styleTotalRow(totAll);
    s3.autoFilter = { from: { row: 1, column: 1 }, to: { row: s3LastData, column: 19 } };
  }

  // ------------------------------------------------------------
  //  SHEET 4: CHI TIẾT HÀNG HÓA BÁN RA
  // ------------------------------------------------------------
  const s4 = wb.addWorksheet("Chi tiết hàng hóa", {
    properties: { tabColor: { argb: "FF8B5CF6" } },
  });
  s4.columns = [
    { header: "STT", key: "stt", width: 6 },
    { header: "Ngày", key: "date", width: 13 },
    { header: "Mã đơn", key: "order_number", width: 18 },
    { header: "SKU", key: "sku", width: 18 },
    { header: "Tên hàng hóa / dịch vụ", key: "product_name", width: 34 },
    { header: "Biến thể / Cấu hình", key: "variant_name", width: 22 },
    { header: "ĐVT", key: "unit", width: 7 },
    { header: "SL", key: "quantity", width: 7 },
    { header: "Đơn giá bán", key: "unit_price", width: 15 },
    { header: "Thành tiền bán", key: "total_price", width: 16 },
    { header: "Đơn giá vốn", key: "unit_cost", width: 15 },
    { header: "Thành tiền vốn", key: "cost_total", width: 16 },
    { header: "Lợi nhuận gộp", key: "profit", width: 16 },
    { header: "Trạng thái đơn", key: "status", width: 14 },
  ];
  styleTableHeader(s4.getRow(1));
  s4.views = [{ state: "frozen", ySplit: 1 }];

  for (const r of itemRows) {
    s4.addRow(r);
  }
  const s4LastData = itemRows.length + 1;
  s4.getColumn(1).alignment = { horizontal: "center" };
  s4.getColumn(2).alignment = { horizontal: "center" };
  s4.getColumn(7).alignment = { horizontal: "center" };
  for (const colIdx of [8, 9, 10, 11, 12, 13]) {
    s4.getColumn(colIdx).numFmt = MONEY_FMT;
    s4.getColumn(colIdx).alignment = { horizontal: "right" };
  }
  if (itemRows.length > 0) {
    applyDataBorders(s4, 2, s4LastData);
    const tot = s4.addRow({
      date: "TỔNG CỘNG",
      quantity: { formula: `SUM(H2:H${s4LastData})` },
      total_price: { formula: `SUM(J2:J${s4LastData})` },
      cost_total: { formula: `SUM(L2:L${s4LastData})` },
      profit: { formula: `SUM(M2:M${s4LastData})` },
    });
    styleTotalRow(tot);
    s4.autoFilter = { from: { row: 1, column: 1 }, to: { row: s4LastData, column: 14 } };
  }

  // ------------------------------------------------------------
  //  SHEET 5: CHI TIẾT THANH TOÁN (ĐỐI CHIẾU NGÂN HÀNG)
  // ------------------------------------------------------------
  const s5 = wb.addWorksheet("Chi tiết thanh toán", {
    properties: { tabColor: { argb: "FFF59E0B" } },
  });
  s5.columns = [
    { header: "STT", key: "stt", width: 6 },
    { header: "Thời gian TT", key: "paid_at", width: 18 },
    { header: "Mã đơn", key: "order_number", width: 18 },
    { header: "Khách hàng", key: "customer_name", width: 22 },
    { header: "SĐT", key: "customer_phone", width: 14 },
    { header: "Phương thức", key: "method", width: 16 },
    { header: "Mã giao dịch", key: "transaction_code", width: 22 },
    { header: "Số tiền", key: "amount", width: 17 },
    { header: "Trạng thái", key: "status", width: 15 },
  ];
  styleTableHeader(s5.getRow(1));
  s5.views = [{ state: "frozen", ySplit: 1 }];

  for (const r of paymentRows) {
    s5.addRow(r);
  }
  const s5LastData = paymentRows.length + 1;
  s5.getColumn(1).alignment = { horizontal: "center" };
  s5.getColumn(2).alignment = { horizontal: "center" };
  s5.getColumn(8).numFmt = MONEY_FMT;
  s5.getColumn(8).alignment = { horizontal: "right" };
  if (paymentRows.length > 0) {
    applyDataBorders(s5, 2, s5LastData);
    const tot = s5.addRow({
      paid_at: "TỔNG CỘNG",
      amount: { formula: `SUM(H2:H${s5LastData})` },
    });
    styleTotalRow(tot);
    s5.autoFilter = { from: { row: 1, column: 1 }, to: { row: s5LastData, column: 9 } };
  }

  const rawBuf = await wb.xlsx.writeBuffer();
  const buf = Buffer.isBuffer(rawBuf) ? rawBuf : Buffer.from(rawBuf);
  const today = new Date().toISOString().slice(0, 10);
  return excelResponse(buf, `bao-cao-doanh-thu-thue-${today}.xlsx`);
}
