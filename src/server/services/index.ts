/**
 * Aggregated service registry. Má»—i entity = 1 export tá»« factory.
 * Entity nÃ o cáº§n logic riÃªng (orders checkout, inventory transfer...) thÃ¬
 * import service viáº¿t tay tá»« file riÃªng (xem cuá»‘i file).
 */
import { createCrud, type ListQuery } from "./_crud-factory";
import { rangeOf, paginated } from "@/lib/api/response";

// ===== Organizations & people =====
export const organizationsService = createCrud({
  table: "organizations",
  searchColumns: ["name", "code"],
  allowedSortColumns: ["name", "created_at"],
  defaultOrder: { column: "created_at", ascending: false },
});

// â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

// â”€â”€ Multi-shop removed: shopsService Ä‘Ã£ bá»‹ xoÃ¡ vÃ¬ chá»‰ cÃ³ 1 cá»­a hÃ ng. â”€â”€â”€â”€â”€â”€â”€â”€
// Táº¥t cáº£ entities khÃ¡c giá» dÃ¹ng tá»• chá»©c Ä‘á»ƒ filter (organization_id).

export const warehousesService = createCrud({
  table: "warehouses",
  searchColumns: ["name", "code"],
  allowedSortColumns: ["name", "created_at"],
  defaultOrder: { column: "created_at", ascending: false },
  autoStampOrg: true,
});

export const userProfilesService = createCrud({
  table: "user_profiles",
  searchColumns: ["full_name", "phone"],
  allowedSortColumns: ["full_name", "created_at"],
  defaultOrder: { column: "created_at", ascending: false },
  autoStampOrg: true,
});

export const rolesService = createCrud({
  table: "roles",
  searchColumns: ["name", "code"],
  allowedSortColumns: ["name", "created_at"],
  defaultOrder: { column: "created_at", ascending: false },
  autoStampOrg: true,
});

export const permissionsService = createCrud({
  table: "permissions",
  searchColumns: ["code", "description"],
  allowedSortColumns: ["code"],
  defaultOrder: { column: "code", ascending: true },
});

export const shopStaffService = createCrud({
  table: "shop_staff",
  allowedSortColumns: ["created_at"],
  defaultOrder: { column: "created_at", ascending: false },
});

// ===== Catalog =====
export const brandsService = createCrud({
  table: "brands",
  searchColumns: ["name", "slug"],
  allowedSortColumns: ["name", "created_at"],
  defaultOrder: { column: "created_at", ascending: false },
  autoStampOrg: true,
});

export const categoriesService = createCrud({
  table: "categories",
  searchColumns: ["name", "slug"],
  allowedSortColumns: ["name", "position", "created_at"],
  defaultOrder: { column: "position", ascending: true },
  autoStampOrg: true,
});

export const specTemplatesService = createCrud({
  table: "spec_templates",
  searchColumns: ["name"],
  allowedSortColumns: ["name", "created_at"],
  defaultOrder: { column: "created_at", ascending: false },
  autoStampOrg: true,
});

export { productsService } from "./products-service";

const baseProductVariantsService = createCrud({
  table: "product_variants",
  searchColumns: ["sku", "barcode", "name"],
  allowedSortColumns: ["sku", "selling_price", "created_at"],
  defaultOrder: { column: "created_at", ascending: false },
  autoStampOrg: false,
});

export const productVariantsService = {
  ...baseProductVariantsService,
  /**
   * Xoá biến thể an toàn:
   * - Nếu chưa phát sinh giao dịch (đơn hàng, nhập xuất kho, serial...) → xoá hẳn.
   * - Nếu dính ràng buộc khoá ngoại (FK 23503, VD `inventory_transactions`, `order_items`)
   *   → chuyển sang ẩn (`is_active = false`) và đặt tồn kho = 0 để giữ toàn vẹn lịch sử.
   */
  async remove(
    db: Parameters<typeof baseProductVariantsService.remove>[0],
    id: string,
  ): Promise<{ id: string; archived?: boolean }> {
    const { error } = await db.from("product_variants").delete().eq("id", id);
    if (!error) {
      return { id, archived: false };
    }

    const pgErr = error as { code?: string };
    if (pgErr.code === "23503") {
      // Soft-delete: tắt active + đưa tồn kho về 0
      const { error: updateErr } = await db
        .from("product_variants")
        .update({ is_active: false })
        .eq("id", id);
      if (updateErr) throw updateErr;

      await db
        .from("stock_levels")
        .update({ available_qty: 0 })
        .eq("product_variant_id", id);

      return { id, archived: true };
    }

    throw error;
  },
};

export const serialNumbersService = createCrud({
  table: "serial_numbers",
  searchColumns: ["serial", "imei"],
  allowedSortColumns: ["imported_at", "sold_at"],
  defaultOrder: { column: "imported_at", ascending: false },
});

// ===== Customers / Suppliers =====
export const customersService = createCrud({
  table: "customers",
  searchColumns: ["full_name", "phone", "email"],
  allowedSortColumns: ["full_name", "created_at", "loyalty_points"],
  defaultOrder: { column: "created_at", ascending: false },
  autoStampOrg: true,
});

export const suppliersService = createCrud({
  table: "suppliers",
  searchColumns: ["company_name", "tax_code", "phone", "email"],
  allowedSortColumns: ["company_name", "created_at"],
  defaultOrder: { column: "created_at", ascending: false },
  autoStampOrg: true,
});

// ===== Inventory =====
export const purchaseOrdersService = createCrud({
  table: "purchase_orders",
  searchColumns: ["po_number"],
  allowedSortColumns: ["po_number", "ordered_at", "created_at"],
  defaultOrder: { column: "created_at", ascending: false },
});

export const purchaseOrderItemsService = createCrud({
  table: "purchase_order_items",
  allowedSortColumns: [],
  defaultOrder: { column: "id", ascending: true },
});

export const inventoryTxService = createCrud({
  table: "inventory_transactions",
  searchColumns: ["note", "reference_type"],
  allowedSortColumns: ["created_at"],
  defaultOrder: { column: "created_at", ascending: false },
  autoStampOrg: true,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const stockLevelsService: any = {
  table: "stock_levels",
  async list(db: any, query: ListQuery = {}) {
    const page = Math.max(1, Number(query.page ?? 1));
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize ?? 20)));
    const { from, to } = rangeOf(page, pageSize);
    let q = db.from("stock_levels").select("*", { count: "exact" }).range(from, to);
    if (query.filters) {
      for (const [k, v] of Object.entries(query.filters)) {
        if (v === null || v === undefined || v === "") continue;
        q = q.eq(k, v);
      }
    }
    q = q.order("warehouse_id", { ascending: true });
    const { data, error, count } = await q;
    if (error) throw error;
    return paginated(data ?? [], count ?? 0, page, pageSize);
  },
  getById: async () => { throw Object.assign(new Error("stock_levels khÃ´ng há»— trá»£ getById"), { status: 400 }); },
  create: async () => { throw Object.assign(new Error("stock_levels khÃ´ng há»— trá»£ create, dÃ¹ng /adjust"), { status: 400 }); },
  update: async () => { throw Object.assign(new Error("stock_levels khÃ´ng há»— trá»£ update, dÃ¹ng /adjust"), { status: 400 }); },
  remove: async () => { throw Object.assign(new Error("stock_levels khÃ´ng há»— trá»£ delete"), { status: 400 }); },
};

// ===== Sales =====
export const ordersService = createCrud({
  table: "orders",
  searchColumns: ["order_number", "note"],
  allowedSortColumns: ["order_number", "created_at", "total_amount"],
  defaultOrder: { column: "created_at", ascending: false },
  autoStampOrg: true,
});

export const orderItemsService = createCrud({
  table: "order_items",
  allowedSortColumns: [],
  defaultOrder: { column: "id", ascending: true },
});

export const paymentsService = createCrud({
  table: "payments",
  searchColumns: ["transaction_code"],
  allowedSortColumns: ["paid_at"],
  defaultOrder: { column: "paid_at", ascending: false },
});

export const posSessionsService = createCrud({
  table: "pos_sessions",
  allowedSortColumns: ["opened_at"],
  defaultOrder: { column: "opened_at", ascending: false },
});

export const loyaltyTxService = createCrud({
  table: "loyalty_transactions",
  allowedSortColumns: ["created_at"],
  defaultOrder: { column: "created_at", ascending: false },
});

// ===== Returns & Status Logs =====
export const orderStatusLogsService = createCrud({
  table: "order_status_logs",
  allowedSortColumns: ["created_at"],
  defaultOrder: { column: "created_at", ascending: false },
});

export const returnOrdersService = createCrud({
  table: "return_orders",
  searchColumns: ["return_number", "reason", "note"],
  allowedSortColumns: ["return_number", "created_at", "refund_amount"],
  defaultOrder: { column: "created_at", ascending: false },
  autoStampOrg: true,
});

export const returnOrderItemsService = createCrud({
  table: "return_order_items",
  allowedSortColumns: ["created_at"],
  defaultOrder: { column: "created_at", ascending: false },
});

// ===== After-sale =====
export const warrantiesService = createCrud({
  table: "warranties",
  searchColumns: ["device_name", "serial_number_id", "customer_id", "order_id", "repair_ticket_id"],
  allowedSortColumns: ["start_date", "end_date"],
  defaultOrder: { column: "start_date", ascending: false },
});

export const repairTicketsService = createCrud({
  table: "repair_tickets",
  searchColumns: ["device_name", "serial_number", "issue_description"],
  allowedSortColumns: ["created_at"],
  defaultOrder: { column: "created_at", ascending: false },
});

/**
 * Override `list` Ä‘á»ƒ join khÃ¡ch hÃ ng + báº£o hÃ nh sá»­a chá»¯a.
 * Tráº£ vá» cÃ¡c trÆ°á»ng bá»• sung:
 *  - `customer_full_name`, `customer_phone`           (tá»« báº£ng customers)
 *  - `warranty_end_date`, `warranty_start_date`        (tá»« báº£ng warranties loáº¡i "repair")
 *  - `issue_description`, `repair_solution`            (Ä‘Ã£ cÃ³ sáºµn nhÆ°ng Ä‘Æ°á»£c expose rÃµ)
 *
 * DÃ¹ng Ä‘á»ƒ hiá»ƒn thá»‹ danh sÃ¡ch phiáº¿u á»Ÿ POS (chá»n phiáº¿u Ä‘á»ƒ tÃ­nh tiá»n) mÃ  khÃ´ng cáº§n
 * gá»i thÃªm 2-3 request phá»¥.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
const baseRepairList = repairTicketsService.list;
(repairTicketsService as any).list = async function listWithJoins(
  db: any,
  query: ListQuery = {},
) {
  const page = Math.max(1, Number(query.page ?? 1));
  const pageSize = Math.min(200, Math.max(1, Number(query.pageSize ?? 20)));
  const { from, to } = rangeOf(page, pageSize);

  let q = db
    .from("repair_tickets")
    .select(
      `*,
       customer:customers!repair_tickets_customer_id_fkey ( id, full_name, phone ),
       warranty:warranties!warranties_repair_ticket_id_fkey ( id, end_date, start_date, status )`,
      { count: "exact" },
    )
    .range(from, to);

  if (query.search) {
    const term = query.search.replace(/[%_]/g, "");
    q = q.or(
      `device_name.ilike.%${term}%,serial_number.ilike.%${term}%,issue_description.ilike.%${term}%`,
    );
  }

  if (query.filters) {
    for (const [k, v] of Object.entries(query.filters)) {
      if (v === null || v === undefined || v === "") continue;
      if (k.endsWith("__in")) {
        const col = k.slice(0, -4);
        const ids = String(v)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        if (ids.length === 1) q = q.eq(col, ids[0]);
        else if (ids.length > 1) q = q.in(col, ids);
        continue;
      }
      q = q.eq(k, v as string | number | boolean);
    }
  }

  let sortCol = "created_at";
  let asc = false;
  if (query.sort) {
    const [col, dir] = String(query.sort).split(":");
    if (["created_at", "completed_at", "delivered_at"].includes(col)) {
      sortCol = col;
      asc = dir !== "desc";
    }
  }

  const { data, error, count } = await q.order(sortCol, { ascending: asc });
  if (error) throw error;

  // Flatten cho gá»n FE
  const items = (data ?? []).map((r: any) => {
    const w = Array.isArray(r.warranty) ? r.warranty[0] : r.warranty;
    return {
      ...r,
      customer_full_name: r.customer?.full_name ?? null,
      customer_phone: r.customer?.phone ?? null,
      warranty_end_date: w?.end_date ?? null,
      warranty_start_date: w?.start_date ?? null,
      warranty_status: w?.status ?? null,
    };
  });

  return paginated(items as any, count ?? 0, page, pageSize);
};
/* eslint-enable @typescript-eslint/no-explicit-any */
// Giá»¯ tham chiáº¿u Ä‘á»ƒ trÃ¡nh lá»—i "unused" náº¿u eslint phÃ n nÃ n
void baseRepairList;

export const tradeInService = createCrud({
  table: "trade_in_requests",
  searchColumns: ["device_name", "serial_number"],
  allowedSortColumns: ["created_at"],
  defaultOrder: { column: "created_at", ascending: false },
});

export const repairServicesService = createCrud({
  table: "repair_services",
  searchColumns: ["name", "description"],
  allowedSortColumns: ["name", "price_min", "position", "created_at"],
  defaultOrder: { column: "position", ascending: true },
  autoStampOrg: true,
});

// ===== Misc =====
/**
 * `settingsService` á»Ÿ Ä‘Ã¢y dÃ¹ng báº£n custom (xem ./settings-service.ts) thay vÃ¬
 * `createCrud` thuáº§n, Ä‘á»ƒ khi admin thay Ä‘á»•i setting thuá»™c nhÃ³m `store` /
 * `legal` / `contact` / `footer` thÃ¬ server-side cache cá»§a
 * `/api/public/store-info` + `/api/public/footer` tá»± Ä‘á»™ng bá»‹ invalidate
 * thÃ´ng qua `revalidateTag(...)`.
 *
 * Náº¿u dÃ¹ng `createCrud` thuáº§n thÃ¬ setting Ä‘Ã£ Ä‘á»•i nhÆ°ng cache váº«n cÅ©
 * (Next.js `unstable_cache` TTL 1 giá»), dáº«n Ä‘áº¿n header / footer / trang
 * liÃªn há»‡ hiá»ƒn thá»‹ sai cho Ä‘áº¿n khi cache háº¿t háº¡n.
 */
export { settingsService } from "./settings-service";

export const auditLogsService = createCrud({
  table: "audit_logs",
  allowedSortColumns: ["created_at"],
  defaultOrder: { column: "created_at", ascending: false },
  autoStampOrg: true,
});

// ===== Logic riêng — re-export từ file đặc thù =====
export { checkoutService } from "./checkout-service";
export { repairCheckoutService } from "./repair-checkout-service";
export { inventoryActionsService } from "./inventory-actions-service";
export { returnsService, orderStatusService } from "./returns-service";
export { posSessionActionsService } from "./pos-session-actions-service";
