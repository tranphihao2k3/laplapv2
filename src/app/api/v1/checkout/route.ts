import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requirePermission, requireOrg } from "@/lib/api/guard";
import { ok, handleError, fail } from "@/lib/api/response";
import { writeAuditLog } from "@/lib/api/audit";
import { checkoutSchema } from "@/lib/validators/sales";
import { checkoutService } from "@/server/services";
import { giftStockService } from "@/server/services/gift-stock-service";
import { checkoutWarrantyService } from "@/server/services/checkout-warranty-service";
import { resolveVoucher, type VoucherRow } from "@/lib/vouchers/resolve";
import { posVoucherIdentity } from "@/lib/vouchers/identity";
import { invalidateStorefrontCache } from "@/lib/cache/public-products-cache";

export async function POST(req: NextRequest) {
  try {
    const { user, orgId } = await requireOrg();
    await requirePermission("orders.create");
    const supabase = await createClient();
    const body = checkoutSchema.parse(await req.json());

    // Shop's warehouse(s)
    const { data: warehouses } = await supabase
      .from("warehouses")
      .select("id, name, type")
      .eq("shop_id", body.shop_id)
      .eq("is_active", true);

    const shopWarehouses = (warehouses ?? []) as Array<{ id: string; name: string | null; type: string | null }>;
    if (shopWarehouses.length === 0) {
      return fail("NO_WAREHOUSE", "Cửa hàng chưa có kho. Vui lòng liên hệ quản trị.", 400);
    }

    const shopWarehouseIds = shopWarehouses.map((w) => w.id);

    // Kiểm tra tồn kho - chỉ bán trong phạm vi tồn của cửa hàng đang chọn
    for (const item of body.items) {
      const qty_needed = item.quantity;

      const { data: shopStocks } = await supabase
        .from("stock_levels")
        .select("warehouse_id, available_qty")
        .eq("product_variant_id", item.product_variant_id)
        .in("warehouse_id", shopWarehouseIds);

      const stockRows = (shopStocks ?? []) as Array<{ warehouse_id: string; available_qty: number | null }>;
      const shopAvailable = stockRows.reduce((sum, s) => sum + (s.available_qty ?? 0), 0);
      if (shopAvailable < qty_needed) {
        return fail(
          "INSUFFICIENT_STOCK",
          `Không đủ tồn kho tại cửa hàng: variant=${item.product_variant_id} qty=${qty_needed} have=${shopAvailable}`,
          409,
          { variant_id: item.product_variant_id, requested_qty: qty_needed, available_qty: shopAvailable },
        );
      }
    }

    // ===== Voucher: validate + tính giảm giá ở server =====
    // Subtotal tính từ giá bán thật (unit_price từ POS, fallback selling_price)
    // trừ giảm giá tay/loyalty → base để so min_order + tính % / số tiền voucher.
    const admin = createAdminClient();
    let appliedVoucher: VoucherRow | null = null;
    let voucherDiscount = 0;
    // Mốc giới hạn lượt dùng voucher tính theo KHÁCH (SĐT → cus:<id> →
    // pos-walkin), không theo user_id — máy POS dùng chung 1 tài khoản admin.
    // Phải khớp với mốc POS gửi khi validate lúc áp mã (lib/vouchers/identity).
    let voucherIdentity = "";
    if (body.voucher_code) {
      const variantIds = body.items.map((i) => i.product_variant_id);
      const { data: vRowsRaw } = await admin
        .from("product_variants")
        .select("id, product_id, selling_price, product:products(category_id)")
        .in("id", variantIds);
      type VRow = {
        id: string;
        product_id: string | null;
        selling_price: number | null;
        product:
          | { category_id: string | null }[]
          | { category_id: string | null }
          | null;
      };
      const vRows = (vRowsRaw ?? []) as unknown as VRow[];
      const vMap = new Map(vRows.map((v) => [v.id, v]));
      const catOf = (p: VRow["product"]): string | null =>
        Array.isArray(p) ? (p[0]?.category_id ?? null) : (p?.category_id ?? null);
      const subtotal = body.items.reduce((s, i) => {
        const v = vMap.get(i.product_variant_id);
        const price = i.unit_price ?? Number(v?.selling_price ?? 0);
        return s + price * i.quantity;
      }, 0);
      const base = Math.max(0, subtotal - body.discount_amount);
      const productIds = [
        ...new Set(
          vRows
            .map((v) => v.product_id)
            .filter((id): id is string => Boolean(id)),
        ),
      ];
      const categoryIds = [
        ...new Set(
          vRows.map((v) => catOf(v.product)).filter((id): id is string => Boolean(id)),
        ),
      ];
      voucherIdentity = posVoucherIdentity(body.customer_phone, body.customer_id);
      const result = await resolveVoucher(admin, {
        code: body.voucher_code,
        subtotal: base,
        productIds,
        categoryIds,
        authUserId: user.id,
        userIdentifier: voucherIdentity,
      });
      if (!result.ok) return fail("INVALID_VOUCHER", result.message, 400);
      appliedVoucher = result.voucher;
      voucherDiscount = result.discount;
    }

    // Gọi RPC checkout (đẩy voucher discount vào discount_amount chung)
    const data = await checkoutService.checkout(supabase, {
      ...body,
      discount_amount: body.discount_amount + voucherDiscount,
    });

    // Trừ tồn quà tặng kèm (RPC chỉ trừ máy chính)
    const orderId = String((data as { order_id?: string })?.order_id ?? "");

    // Ghi nhận voucher sau khi đơn đã tạo thành công (best-effort — đơn đã
    // hoàn tất nên không fail request nếu bước ghi nhận lỗi).
    if (orderId && appliedVoucher) {
      try {
        await admin
          .from("orders")
          .update({ voucher_id: appliedVoucher.id, voucher_discount: voucherDiscount })
          .eq("id", orderId);
        await admin.from("voucher_usages").insert({
          voucher_id: appliedVoucher.id,
          user_id: user.id,
          user_identifier: voucherIdentity,
          order_id: orderId,
          discount_amount: voucherDiscount,
        });
        const { data: vcur } = await admin
          .from("vouchers")
          .select("quantity_used")
          .eq("id", appliedVoucher.id)
          .maybeSingle();
        await admin
          .from("vouchers")
          .update({ quantity_used: Number(vcur?.quantity_used ?? 0) + 1 })
          .eq("id", appliedVoucher.id);
        if (body.customer_id) {
          await admin
            .from("voucher_claims")
            .update({ used_at: new Date().toISOString(), order_id: orderId })
            .eq("customer_id", body.customer_id)
            .eq("voucher_id", appliedVoucher.id)
            .is("used_at", null);
        }
      } catch (vErr) {
        console.warn("[checkout] ghi nhận voucher thất bại:", vErr);
      }
    }

    let giftDeduct: Awaited<ReturnType<typeof giftStockService.deductForSoldItems>> | null =
      null;
    if (orderId) {
      try {
        giftDeduct = await giftStockService.deductForSoldItems(supabase, {
          shopId: body.shop_id,
          orderId,
          userId: user.id,
          orgId,
          items: body.items.map((i) => ({
            product_variant_id: i.product_variant_id,
            quantity: i.quantity,
          })),
        });
      } catch (giftErr) {
        console.warn("[checkout] trừ tồn quà tặng thất bại:", giftErr);
      }

      // Tự động chuyển sản phẩm chính sang "archived" nếu tổng tồn kho của tất cả biến thể active về <= 0
      try {
        const soldVariantIds = [...new Set(body.items.map((i) => i.product_variant_id))];
        if (soldVariantIds.length > 0) {
          const { data: soldVariants } = await admin
            .from("product_variants")
            .select("product_id")
            .in("id", soldVariantIds);
          const productIds = [
            ...new Set(
              (soldVariants ?? [])
                .map((v: { product_id: string | null }) => v.product_id)
                .filter((id): id is string => Boolean(id)),
            ),
          ];
          if (productIds.length > 0) {
            const { data: allVariants } = await admin
              .from("product_variants")
              .select("id, product_id, is_active")
              .in("product_id", productIds);
            const activeVariants = (allVariants ?? []).filter(
              (v: { is_active?: boolean | null }) => v.is_active !== false,
            );
            const variantIdsToCheck = activeVariants.map((v: { id: string }) => v.id);
            const stockByVariant = new Map<string, number>();
            if (variantIdsToCheck.length > 0) {
              const { data: stocks } = await admin
                .from("stock_levels")
                .select("product_variant_id, available_qty")
                .in("product_variant_id", variantIdsToCheck);
              for (const s of (stocks ?? []) as { product_variant_id: string | null; available_qty: number | null }[]) {
                if (!s.product_variant_id) continue;
                stockByVariant.set(
                  s.product_variant_id,
                  (stockByVariant.get(s.product_variant_id) ?? 0) + Number(s.available_qty ?? 0),
                );
              }
            }
            const totalStockByProduct = new Map<string, number>();
            for (const pid of productIds) totalStockByProduct.set(pid, 0);
            for (const v of activeVariants as { id: string; product_id: string | null }[]) {
              if (!v.product_id) continue;
              const prev = totalStockByProduct.get(v.product_id) ?? 0;
              totalStockByProduct.set(v.product_id, prev + (stockByVariant.get(v.id) ?? 0));
            }
            const outOfStockIds = [...totalStockByProduct.entries()]
              .filter(([, qty]) => qty <= 0)
              .map(([pid]) => pid);
            if (outOfStockIds.length > 0) {
              await admin
                .from("products")
                .update({ status: "archived" })
                .in("id", outOfStockIds)
                .eq("status", "active");
            }
          }
        }
      } catch (archiveErr) {
        console.warn("[checkout] tự động lưu trữ sản phẩm hết hàng thất bại:", archiveErr);
      }

      // Xoá cache storefront ngay để tồn kho / trạng thái hết hàng cập nhật tức thì
      invalidateStorefrontCache();
    }

    // Đồng bộ bảo hành: tạo/cập nhật warranty cho các dòng có chỉ định
    // warranty_months / warranty_end_date (giống luồng "Tạo nhanh bảo hành").
    let warrantySync: { created: number; updated: number; skipped: number; errors: string[] } | null = null;
    if (orderId) {
      try {
        const orderRow = await supabase
          .from("orders")
          .select("created_at, customer_id")
          .eq("id", orderId)
          .maybeSingle();
        const orderCreatedAt = (orderRow.data?.created_at as string) ?? new Date().toISOString();
        const orderCustomerId = (orderRow.data?.customer_id as string | null) ?? body.customer_id ?? null;

        warrantySync = await checkoutWarrantyService.sync({
          db: supabase,
          orderId,
          orderCreatedAt,
          customerId: orderCustomerId,
          items: body.items.map((i) => ({
            product_variant_id: i.product_variant_id,
            serial_id: i.serial_id ?? null,
            warranty_months: i.warranty_months ?? null,
            warranty_end_date: i.warranty_end_date ?? null,
          })),
          warrantyStart: body.warranty_start ?? null,
        });
      } catch (wErr) {
        console.warn("[checkout] đồng bộ bảo hành thất bại:", wErr);
      }
    }

    const payload = {
      ...(data as object),
      gift_deductions: giftDeduct?.deducted ?? [],
      gift_warnings: giftDeduct?.warnings ?? [],
      warranty_sync: warrantySync,
    };

    await writeAuditLog({
      supabase,
      userId: user.id,
      organizationId: orgId,
      entityType: "orders",
      entityId: orderId,
      action: "action",
      afterData: payload,
      ipAddress: req.headers.get("x-forwarded-for"),
    });

    return ok(payload, { status: 201 });
  } catch (e) {
    const err = e as { code?: string; message?: string; details?: unknown };
    if (err?.code === "INSUFFICIENT_STOCK") {
      return fail("INSUFFICIENT_STOCK", err.message ?? "Không đủ tồn kho", 409, err.details);
    }
    return handleError(e);
  }
}