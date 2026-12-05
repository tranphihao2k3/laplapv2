import { type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/api/guard";
import { ok, handleError } from "@/lib/api/response";

type SB = Awaited<ReturnType<typeof createClient>>;

type OrderRow = {
  id: string;
  status: string | null;
  payment_status: string | null;
  total_amount: number | null;
  channel: string | null;
  created_by: string | null;
  shop_id: string | null;
  created_at: string | null;
  order_number: string;
  customer_id: string | null;
};

async function countTable(supabase: SB, table: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { count } = await (supabase.from(table as any) as any).select("*", { count: "exact", head: true });
  return count ?? 0;
}

/** Build danh sách N ngày gần nhất (key YYYY-MM-DD) theo thứ tự cũ → mới. */
function lastNDays(n: number, now: Date = new Date()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

/** Lấy tuần hiện tại + tuần trước để so sánh. */
function weekBounds(now: Date): { thisStart: string; prevStart: string; prevEnd: string } {
  const dow = now.getDay();
  const thisStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow)
    .toISOString()
    .slice(0, 10);
  const prevStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow - 7)
    .toISOString()
    .slice(0, 10);
  const prevEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow - 1)
    .toISOString()
    .slice(0, 10);
  return { thisStart, prevStart, prevEnd };
}

async function fetchOrders(supabase: SB): Promise<OrderRow[]> {
  const { data } = await supabase
    .from("orders")
    .select("id, status, payment_status, total_amount, channel, created_by, shop_id, created_at, order_number, customer_id")
    .limit(10000);
  return (data ?? []) as OrderRow[];
}

// ============================================================
//  SECTION BUILDERS (mỗi phần chỉ query bảng nó thực sự cần)
// ============================================================

async function buildOverview(supabase: SB, sharedOrders?: OrderRow[]) {
  const [orders, totalCustomers] = await Promise.all([
    sharedOrders ? Promise.resolve(sharedOrders) : fetchOrders(supabase),
    countTable(supabase, "customers"),
  ]);

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay()).toISOString();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  const ordersToday = orders.filter((o) => o.created_at && o.created_at >= todayStart);
  const ordersThisWeek = orders.filter((o) => o.created_at && o.created_at >= weekStart);
  const ordersThisMonth = orders.filter((o) => o.created_at && o.created_at >= monthStart);

  const completedOrders = orders.filter((o) => o.status === "completed" || o.status === "fulfilled");
  const cancelledOrders = orders.filter((o) => o.status === "cancelled");

  const revenueTotal = completedOrders.reduce((s, o) => s + Number(o.total_amount ?? 0), 0);
  const revenueToday = ordersToday
    .filter((o) => o.status === "completed" || o.status === "fulfilled")
    .reduce((s, o) => s + Number(o.total_amount ?? 0), 0);
  const revenueThisWeek = ordersThisWeek
    .filter((o) => o.status === "completed" || o.status === "fulfilled")
    .reduce((s, o) => s + Number(o.total_amount ?? 0), 0);
  const revenueThisMonth = ordersThisMonth
    .filter((o) => o.status === "completed" || o.status === "fulfilled")
    .reduce((s, o) => s + Number(o.total_amount ?? 0), 0);

  const newCustomersToday = ordersToday
    .filter((o): o is OrderRow & { customer_id: string } => !!o.customer_id)
    .reduce((acc, o) => acc.add(o.customer_id), new Set<string>()).size;
  const newCustomersThisWeek = ordersThisWeek
    .filter((o): o is OrderRow & { customer_id: string } => !!o.customer_id)
    .reduce((acc, o) => acc.add(o.customer_id), new Set<string>()).size;
  const newCustomersThisMonth = ordersThisMonth
    .filter((o): o is OrderRow & { customer_id: string } => !!o.customer_id)
    .reduce((acc, o) => acc.add(o.customer_id), new Set<string>()).size;

  const aov = completedOrders.length > 0 ? revenueTotal / completedOrders.length : 0;
  const cancellationRate = orders.length > 0 ? (cancelledOrders.length / orders.length) * 100 : 0;

  const dailyBuckets = new Map<string, { revenue: number; orders: number; cancelled: number }>();
  const orderStatusDist: Record<string, number> = {};
  const paymentStatusDist: Record<string, number> = {};
  const custByDay = new Map<string, Set<string>>();

  for (const o of orders) {
    const st = o.status ?? "unknown";
    orderStatusDist[st] = (orderStatusDist[st] ?? 0) + 1;
    const ps = o.payment_status ?? "unknown";
    paymentStatusDist[ps] = (paymentStatusDist[ps] ?? 0) + 1;

    if (!o.created_at) continue;
    const key = o.created_at.slice(0, 10);
    const e = dailyBuckets.get(key) ?? { revenue: 0, orders: 0, cancelled: 0 };
    if (o.status === "completed" || o.status === "fulfilled") {
      e.revenue += Number(o.total_amount ?? 0);
      e.orders += 1;
    } else if (o.status === "cancelled") {
      e.cancelled += 1;
    }
    dailyBuckets.set(key, e);

    if (o.customer_id) {
      const s = custByDay.get(key) ?? new Set<string>();
      s.add(o.customer_id);
      custByDay.set(key, s);
    }
  }

  const dailyRevenue = [...dailyBuckets.entries()]
    .map(([date, v]) => ({ date, ...v }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const last7 = lastNDays(7, now);
  const last14 = lastNDays(14, now);
  const last30 = lastNDays(30, now);

  const last14Daily = last14.map((d) => {
    const e = dailyBuckets.get(d);
    return { date: d, revenue: e?.revenue ?? 0, orders: e?.orders ?? 0, cancelled: e?.cancelled ?? 0 };
  });
  const last30Daily = last30.map((d) => {
    const e = dailyBuckets.get(d);
    return { date: d, revenue: e?.revenue ?? 0, orders: e?.orders ?? 0, cancelled: e?.cancelled ?? 0 };
  });

  const last7Revenue = last7.map((d) => dailyBuckets.get(d)?.revenue ?? 0);
  const last7Orders = last7.map((d) => dailyBuckets.get(d)?.orders ?? 0);
  const last7Customers = last7.map((d) => custByDay.get(d)?.size ?? 0);
  const last7Aov = last7.map((d) => {
    const b = dailyBuckets.get(d);
    return !b || b.orders === 0 ? 0 : Math.round(b.revenue / b.orders);
  });

  const heatmap30 = last30Daily.map((d) => ({ date: d.date, revenue: d.revenue, orders: d.orders }));

  const { thisStart, prevStart, prevEnd } = weekBounds(now);
  const thisWeekRevenue = completedOrders
    .filter((o) => o.created_at && o.created_at.slice(0, 10) >= thisStart)
    .reduce((s, o) => s + Number(o.total_amount ?? 0), 0);
  const prevWeekRevenue = completedOrders
    .filter((o) => {
      if (!o.created_at) return false;
      const d = o.created_at.slice(0, 10);
      return d >= prevStart && d <= prevEnd;
    })
    .reduce((s, o) => s + Number(o.total_amount ?? 0), 0);
  const thisWeekOrders = orders.filter((o) => o.created_at && o.created_at.slice(0, 10) >= thisStart).length;
  const prevWeekOrders = orders.filter((o) => {
    if (!o.created_at) return false;
    const d = o.created_at.slice(0, 10);
    return d >= prevStart && d <= prevEnd;
  }).length;

  const funnel = {
    placed: orders.length,
    confirmed: orders.filter((o) => o.status !== "pending").length,
    paid: orders.filter((o) => o.payment_status === "paid" || o.payment_status === "partial").length,
    fulfilled: orders.filter((o) => o.status === "fulfilled").length,
    completed: orders.filter((o) => o.status === "completed").length,
  };

  const statusByDay = last7.map((d) => {
    const dayOrders = orders.filter((o) => o.created_at && o.created_at.slice(0, 10) === d);
    const out: Record<string, number> = { pending: 0, confirmed: 0, processing: 0, completed: 0, cancelled: 0 };
    for (const o of dayOrders) {
      const s = o.status ?? "pending";
      if (s in out) out[s] += 1;
      else out[s] = 1;
    }
    return { date: d, ...out };
  });

  return {
    kpi: {
      revenueTotal,
      revenueToday,
      revenueThisWeek,
      revenueThisMonth,
      totalOrders: orders.length,
      ordersToday: ordersToday.length,
      ordersThisWeek: ordersThisWeek.length,
      ordersThisMonth: ordersThisMonth.length,
      completedOrders: completedOrders.length,
      cancelledOrders: cancelledOrders.length,
      aov,
      cancellationRate,
      totalCustomers,
      newCustomersToday,
      newCustomersThisWeek,
      newCustomersThisMonth,
    },
    revenue: {
      dailyRevenue,
      last14Daily,
      last30Daily,
      orderStatusDist,
      paymentStatusDist,
      cancellationRate,
      aov,
    },
    advanced: {
      last7Revenue,
      last7Orders,
      last7Customers,
      last7Aov,
      heatmap30,
      weeklyCompare: {
        thisWeek: { revenue: thisWeekRevenue, orders: thisWeekOrders },
        prevWeek: { revenue: prevWeekRevenue, orders: prevWeekOrders },
      },
      funnel,
      statusByDay,
    },
  };
}

async function buildPayment(supabase: SB, sharedOrders?: OrderRow[]) {
  const [{ data: allPayments }, orders] = await Promise.all([
    supabase.from("payments").select("method, amount, status, created_at").limit(10000),
    sharedOrders
      ? Promise.resolve(sharedOrders)
      : supabase
          .from("orders")
          .select("status, total_amount, channel, created_at")
          .limit(10000)
          .then((r) => (r.data ?? []) as Array<Pick<OrderRow, "status" | "total_amount" | "channel" | "created_at">>),
  ]);

  const payments = (allPayments ?? []) as Array<{
    method: string | null;
    amount: number | null;
    status: string | null;
    created_at: string | null;
  }>;

  const paymentMethodDist: Record<string, { count: number; amount: number }> = {};
  for (const p of payments) {
    const m = p.method ?? "unknown";
    const e = paymentMethodDist[m] ?? { count: 0, amount: 0 };
    e.count += 1;
    e.amount += Number(p.amount ?? 0);
    paymentMethodDist[m] = e;
  }

  const channelDist: Record<string, number> = {};
  let posRevenue = 0;
  let onlineRevenue = 0;
  for (const o of orders) {
    if (o.channel) channelDist[o.channel] = (channelDist[o.channel] ?? 0) + 1;
    if (o.status === "completed" || o.status === "fulfilled") {
      if (o.channel === "pos") posRevenue += Number(o.total_amount ?? 0);
      else onlineRevenue += Number(o.total_amount ?? 0);
    }
  }

  const last7 = lastNDays(7);
  const channelDaily = last7.map((d) => {
    const dayOrders = orders.filter((o) => o.created_at && o.created_at.slice(0, 10) === d);
    const posRev = dayOrders
      .filter((o) => o.channel === "pos" && (o.status === "completed" || o.status === "fulfilled"))
      .reduce((s, o) => s + Number(o.total_amount ?? 0), 0);
    const onlRev = dayOrders
      .filter((o) => o.channel !== "pos" && (o.status === "completed" || o.status === "fulfilled"))
      .reduce((s, o) => s + Number(o.total_amount ?? 0), 0);
    return { date: d, pos: posRev, online: onlRev };
  });

  const methodDaily = last7.map((d) => {
    const dayPays = payments.filter((p) => p.created_at && p.created_at.slice(0, 10) === d);
    const map: Record<string, number> = {};
    for (const p of dayPays) {
      const m = p.method ?? "unknown";
      map[m] = (map[m] ?? 0) + Number(p.amount ?? 0);
    }
    return {
      date: d,
      cash: map.cash ?? 0,
      transfer: map.transfer ?? 0,
      card: map.card ?? 0,
      ewallet: map.ewallet ?? 0,
    };
  });

  return {
    payment: {
      paymentMethodDist,
      channelDist,
      posRevenue,
      onlineRevenue,
      methodDaily,
      channelDaily,
    },
  };
}

async function buildProduct(supabase: SB) {
  const [{ data: orderItems }, { count: lowStockCount }, { data: prodStatusRows }, totalVariants] =
    await Promise.all([
      supabase
        .from("order_items")
        .select("product_variant_id, quantity, total_price, product_snapshot")
        .limit(10000),
      supabase.from("stock_levels").select("*", { count: "exact", head: true }).lte("available_qty", 5),
      supabase.from("products").select("status").limit(5000),
      countTable(supabase, "product_variants"),
    ]);

  const items = (orderItems ?? []) as Array<{
    product_variant_id: string | null;
    quantity: number;
    total_price: number;
    product_snapshot: unknown;
  }>;

  const productSales = new Map<string, { qty: number; revenue: number; name: string }>();
  for (const i of items) {
    const snap = i.product_snapshot as { name?: string } | null;
    const pid = i.product_variant_id ?? (snap?.name ? `snap:${snap.name}` : "unknown");
    const e = productSales.get(pid) ?? { qty: 0, revenue: 0, name: snap?.name ?? "Dịch vụ / khác" };
    e.qty += i.quantity;
    e.revenue += i.total_price;
    productSales.set(pid, e);
  }

  const variantIds = [...productSales.keys()].filter((k) => !k.startsWith("snap:") && k !== "unknown");
  if (variantIds.length > 0) {
    const { data: vRows } = await supabase
      .from("product_variants")
      .select("id, name, sku, product:products(name)")
      .in("id", variantIds.slice(0, 500));
    for (const v of (vRows ?? []) as Array<{
      id: string;
      name: string | null;
      sku: string;
      product: { name: string | null }[] | { name: string | null } | null;
    }>) {
      const pName = Array.isArray(v.product) ? v.product[0]?.name : v.product?.name;
      const label = [pName, v.name].filter(Boolean).join(" - ");
      productSales.set(v.id, {
        ...productSales.get(v.id)!,
        name: label || v.sku || v.id,
      });
    }
  }

  const topSelling = [...productSales.entries()]
    .map(([id, v]) => ({ id, ...v }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 10);

  const productStatusMap: Record<string, number> = {};
  const prodList = (prodStatusRows ?? []) as Array<{ status: string | null }>;
  for (const row of prodList) {
    const s = row.status ?? "unknown";
    productStatusMap[s] = (productStatusMap[s] ?? 0) + 1;
  }

  return {
    product: {
      topSelling,
      lowStockCount: lowStockCount ?? 0,
      totalProducts: prodList.length,
      totalVariants,
      productStatus: productStatusMap,
    },
  };
}

async function buildInventory(supabase: SB) {
  const [
    { data: inventoryTx },
    { data: pendingPOs },
    totalWarehouses,
    totalSuppliers,
    totalStockLevels,
    totalSerials,
  ] = await Promise.all([
    supabase.from("inventory_transactions").select("type, quantity, created_at, unit_cost").limit(10000),
    supabase.from("purchase_orders").select("po_number, status, total_amount, created_at").limit(5000),
    countTable(supabase, "warehouses"),
    countTable(supabase, "suppliers"),
    countTable(supabase, "stock_levels"),
    countTable(supabase, "serial_numbers"),
  ]);

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  const invTxs = (inventoryTx ?? []) as Array<{
    type: string;
    quantity: number;
    created_at: string | null;
    unit_cost: number | null;
  }>;

  let importToday = 0;
  let exportToday = 0;
  let transferToday = 0;
  let monthlyImportValue = 0;

  for (const tx of invTxs) {
    const d = tx.created_at?.slice(0, 10) ?? "";
    if (d === todayStr) {
      if (tx.type === "purchase" || tx.type === "transfer_in") importToday += tx.quantity;
      if (tx.type === "sale" || tx.type === "transfer_out") exportToday += tx.quantity;
      if (tx.type === "transfer_in" || tx.type === "transfer_out") transferToday += tx.quantity;
    }
    if (d >= monthStart.slice(0, 10) && tx.type === "purchase") {
      monthlyImportValue += (tx.unit_cost ?? 0) * tx.quantity;
    }
  }

  const poRows = (pendingPOs ?? []) as Array<{
    po_number: string;
    status: string | null;
    total_amount: number | null;
    created_at: string | null;
  }>;
  const pendingPOCount = poRows.filter((p) => p.status === "sent" || p.status === "partial").length;
  const monthlyPurchaseValue = poRows
    .filter((p) => p.created_at && p.created_at >= monthStart)
    .reduce((s, p) => s + Number(p.total_amount ?? 0), 0);

  const last14 = lastNDays(14, now);
  const inventoryFlow = last14.map((d) => {
    let inbound = 0;
    let outbound = 0;
    let transfer = 0;
    for (const tx of invTxs) {
      if (tx.created_at?.slice(0, 10) !== d) continue;
      if (tx.type === "purchase" || tx.type === "transfer_in") inbound += tx.quantity;
      if (tx.type === "sale" || tx.type === "transfer_out") outbound += tx.quantity;
      if (tx.type === "transfer_in" || tx.type === "transfer_out") transfer += tx.quantity;
    }
    return { date: d, inbound, outbound, transfer };
  });

  return {
    inventory: {
      importToday,
      exportToday,
      transferToday,
      pendingPOCount,
      monthlyImportValue,
      monthlyPurchaseValue,
      totalWarehouses,
      totalSuppliers,
      totalStockLevels,
      totalSerials,
      inventoryFlow,
    },
  };
}

async function buildCustomer(supabase: SB, sharedOrders?: OrderRow[]) {
  const [{ data: customerRows }, { data: loyaltyTx }, orders] = await Promise.all([
    supabase.from("customers").select("id, full_name, phone, tier, loyalty_points, created_at").limit(10000),
    supabase.from("loyalty_transactions").select("type, points, created_at").limit(10000),
    sharedOrders
      ? Promise.resolve(sharedOrders)
      : supabase
          .from("orders")
          .select("customer_id, status, total_amount")
          .limit(10000)
          .then((r) => (r.data ?? []) as Array<Pick<OrderRow, "customer_id" | "status" | "total_amount">>),
  ]);

  const custs = (customerRows ?? []) as Array<{
    id: string;
    full_name: string | null;
    phone: string | null;
    tier: string | null;
    loyalty_points: number | null;
    created_at: string | null;
  }>;

  const custById = new Map(custs.map((c) => [c.id, c]));
  const tierDist: Record<string, number> = {};
  let totalPoints = 0;
  for (const c of custs) {
    const t = c.tier ?? "bronze";
    tierDist[t] = (tierDist[t] ?? 0) + 1;
    totalPoints += c.loyalty_points ?? 0;
  }

  const ltxs = (loyaltyTx ?? []) as Array<{ type: string | null; points: number; created_at: string | null }>;
  let earnedPoints = 0;
  let redeemedPoints = 0;
  for (const l of ltxs) {
    if (l.type === "earn") earnedPoints += l.points;
    if (l.type === "redeem") redeemedPoints += l.points;
  }

  const customerOrderCount = new Map<string, number>();
  const customerSpend = new Map<string, { total: number; orders: number }>();
  for (const o of orders) {
    if (!o.customer_id) continue;
    customerOrderCount.set(o.customer_id, (customerOrderCount.get(o.customer_id) ?? 0) + 1);
    if (o.status === "completed" || o.status === "fulfilled") {
      const e = customerSpend.get(o.customer_id) ?? { total: 0, orders: 0 };
      e.total += Number(o.total_amount ?? 0);
      e.orders += 1;
      customerSpend.set(o.customer_id, e);
    }
  }
  const returningCustomers = [...customerOrderCount.values()].filter((c) => c > 1).length;

  const topCustomers = [...customerSpend.entries()]
    .map(([id, v]) => {
      const c = custById.get(id);
      return {
        id,
        name: c?.full_name ?? c?.phone ?? `Khách #${id.slice(0, 8)}`,
        tier: c?.tier ?? "bronze",
        orders: v.orders,
        total: v.total,
      };
    })
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  return {
    customer: {
      tierDist,
      totalCustomers: custs.length,
      returningCustomers,
      totalPoints,
      earnedPoints,
      redeemedPoints,
      topCustomers,
    },
  };
}

async function buildAfterSale(supabase: SB) {
  const [{ data: warrantyRows }, { data: repairRows }, { data: tradeInRows }] = await Promise.all([
    supabase.from("warranties").select("status, end_date").limit(5000),
    supabase.from("repair_tickets").select("status, created_at, completed_at").limit(5000),
    supabase.from("trade_in_requests").select("status").limit(5000),
  ]);

  const now = new Date();
  const warrs = (warrantyRows ?? []) as Array<{ status: string | null; end_date: string | null }>;
  const warrantyStatusDist: Record<string, number> = {};
  let expiringWarranties = 0;
  for (const w of warrs) {
    const s = w.status ?? "unknown";
    warrantyStatusDist[s] = (warrantyStatusDist[s] ?? 0) + 1;
    if (w.status === "active" && w.end_date) {
      const diff = (new Date(w.end_date).getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
      if (diff >= 0 && diff <= 30) expiringWarranties += 1;
    }
  }

  const repairs = (repairRows ?? []) as Array<{
    status: string | null;
    created_at: string | null;
    completed_at: string | null;
  }>;
  let openRepairs = 0;
  const repairStatusDist: Record<string, number> = {};
  for (const r of repairs) {
    const s = r.status ?? "unknown";
    repairStatusDist[s] = (repairStatusDist[s] ?? 0) + 1;
    if (r.status !== "done" && r.status !== "delivered" && r.status !== "cancelled") openRepairs += 1;
  }

  const trades = (tradeInRows ?? []) as Array<{ status: string | null }>;
  let pendingTradeIns = 0;
  const tradeInStatusDist: Record<string, number> = {};
  for (const t of trades) {
    const s = t.status ?? "unknown";
    tradeInStatusDist[s] = (tradeInStatusDist[s] ?? 0) + 1;
    if (t.status === "pending" || t.status === "evaluating") pendingTradeIns += 1;
  }

  const repairMonths: { key: string; label: string; repairCount: number; avgHours: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const monthLabel = `T${d.getMonth() + 1}`;
    let count = 0;
    let totalHours = 0;
    for (const r of repairs) {
      if (!r.created_at || !r.completed_at) continue;
      const t = new Date(r.created_at);
      if (t < d || t >= nextMonth) continue;
      count += 1;
      totalHours += (new Date(r.completed_at).getTime() - t.getTime()) / (1000 * 60 * 60);
    }
    repairMonths.push({
      key: monthKey,
      label: monthLabel,
      repairCount: count,
      avgHours: count > 0 ? Math.round((totalHours / count) * 10) / 10 : 0,
    });
  }

  return {
    afterSale: {
      openRepairs,
      repairStatusDist,
      totalRepairTickets: repairs.length,
      expiringWarranties,
      warrantyStatusDist,
      totalWarranties: warrs.length,
      pendingTradeIns,
      tradeInStatusDist,
      totalTradeIns: trades.length,
      repairMonths,
    },
  };
}

async function buildPos(supabase: SB, sharedOrders?: OrderRow[]) {
  const [{ data: posSessions }, orders] = await Promise.all([
    supabase
      .from("pos_sessions")
      .select("id, opened_by, difference_cash, closed_at")
      .limit(5000),
    sharedOrders
      ? Promise.resolve(sharedOrders)
      : supabase
          .from("orders")
          .select("created_by, status, total_amount")
          .limit(10000)
          .then((r) => (r.data ?? []) as Array<Pick<OrderRow, "created_by" | "status" | "total_amount">>),
  ]);

  const sessions = (posSessions ?? []) as Array<{
    id: string;
    opened_by: string | null;
    difference_cash: number | null;
    closed_at: string | null;
  }>;
  const openSessions = sessions.filter((s) => !s.closed_at).length;

  const staffIds = [
    ...new Set(
      [...orders.map((o) => o.created_by), ...sessions.map((s) => s.opened_by)].filter(
        (id): id is string => !!id,
      ),
    ),
  ];
  const staffMap = new Map<string, { full_name: string | null; phone: string | null }>();
  if (staffIds.length > 0) {
    const { data: profiles } = await supabase
      .from("user_profiles")
      .select("id, full_name, phone")
      .in("id", staffIds.slice(0, 200));
    for (const p of (profiles ?? []) as Array<{ id: string; full_name: string | null; phone: string | null }>) {
      staffMap.set(p.id, { full_name: p.full_name, phone: p.phone });
    }
  }

  const staffRevenue = new Map<string, { orders: number; revenue: number; name: string }>();
  for (const o of orders) {
    if (!o.created_by) continue;
    if (o.status !== "completed" && o.status !== "fulfilled") continue;
    const e = staffRevenue.get(o.created_by) ?? { orders: 0, revenue: 0, name: o.created_by };
    e.orders += 1;
    e.revenue += Number(o.total_amount ?? 0);
    staffRevenue.set(o.created_by, e);
  }

  const topStaff = [...staffRevenue.entries()]
    .map(([id, v]) => {
      const profile = staffMap.get(id);
      return {
        id,
        name: profile?.full_name ?? profile?.phone ?? v.name.slice(0, 8),
        orders: v.orders,
        revenue: v.revenue,
      };
    })
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  const diffCashSessions = sessions.filter((s) => s.difference_cash !== null && s.difference_cash !== 0);
  const totalDiffCash = diffCashSessions.reduce((s, x) => s + Math.abs(x.difference_cash ?? 0), 0);

  return {
    pos: {
      openSessions,
      totalSessions: sessions.length,
      topStaff,
      diffCashSessions: diffCashSessions.length,
      totalDiffCash,
    },
  };
}

// ============================================================
//  CACHE & HANDLER
// ============================================================

const STATS_CACHE_TTL_MS = 60_000;
const sectionCache = new Map<string, { data: unknown; expiresAt: number }>();

const VALID_SECTIONS = new Set([
  "all",
  "overview",
  "payment",
  "product",
  "inventory",
  "customer",
  "aftersale",
  "pos",
]);

export async function GET(req: NextRequest) {
  try {
    await requireUser();

    const rawSection = req.nextUrl.searchParams.get("section") ?? "all";
    const section = VALID_SECTIONS.has(rawSection) ? rawSection : "all";

    const cached = sectionCache.get(section);
    if (cached && Date.now() < cached.expiresAt) {
      return ok(cached.data);
    }

    const supabase = await createClient();
    let payload: unknown;

    if (section === "overview") {
      payload = await buildOverview(supabase);
    } else if (section === "payment") {
      payload = await buildPayment(supabase);
    } else if (section === "product") {
      payload = await buildProduct(supabase);
    } else if (section === "inventory") {
      payload = await buildInventory(supabase);
    } else if (section === "customer") {
      payload = await buildCustomer(supabase);
    } else if (section === "aftersale") {
      payload = await buildAfterSale(supabase);
    } else if (section === "pos") {
      payload = await buildPos(supabase);
    } else {
      // Legacy full response (cho DashboardStatsPanel hoặc caller không truyền ?section)
      const orders = await fetchOrders(supabase);
      const [
        overview,
        payment,
        product,
        inventory,
        customer,
        afterSale,
        pos,
        totalPayments,
        totalShops,
        totalRoles,
        totalPermissions,
        totalStaff,
        totalUsers,
        totalOrgs,
        totalAuditLogs,
      ] = await Promise.all([
        buildOverview(supabase, orders),
        buildPayment(supabase, orders),
        buildProduct(supabase),
        buildInventory(supabase),
        buildCustomer(supabase, orders),
        buildAfterSale(supabase),
        buildPos(supabase, orders),
        countTable(supabase, "payments"),
        countTable(supabase, "shops"),
        countTable(supabase, "roles"),
        countTable(supabase, "permissions"),
        countTable(supabase, "shop_staff"),
        countTable(supabase, "user_profiles"),
        countTable(supabase, "organizations"),
        countTable(supabase, "audit_logs"),
      ]);

      const recentOrders = [...orders]
        .sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime())
        .slice(0, 10)
        .map((o) => ({
          order_number: o.order_number,
          status: o.status,
          payment_status: o.payment_status,
          total_amount: o.total_amount,
          created_at: o.created_at,
          channel: o.channel,
        }));

      payload = {
        ...overview,
        ...payment,
        ...product,
        ...inventory,
        ...customer,
        ...afterSale,
        ...pos,
        legacy: {
          products: product.product.totalProducts,
          productVariants: product.product.totalVariants,
          orders: orders.length,
          customers: customer.customer.totalCustomers,
          payments: totalPayments,
          stockLevels: inventory.inventory.totalStockLevels,
          serialNumbers: inventory.inventory.totalSerials,
          shops: totalShops,
          warehouses: inventory.inventory.totalWarehouses,
          suppliers: inventory.inventory.totalSuppliers,
          roles: totalRoles,
          permissions: totalPermissions,
          shopStaff: totalStaff,
          userProfiles: totalUsers,
          organizations: totalOrgs,
          auditLogs: totalAuditLogs,
          posSessionOpen: pos.pos.openSessions,
          lowStockCount: product.product.lowStockCount,
          recentOrders,
        },
      };
    }

    sectionCache.set(section, { data: payload, expiresAt: Date.now() + STATS_CACHE_TTL_MS });
    return ok(payload);
  } catch (e) {
    return handleError(e);
  }
}
