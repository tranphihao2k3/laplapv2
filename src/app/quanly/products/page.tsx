"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { toast } from "sonner";
import { Plus, Trash2, Edit, Save, X, FileText, Cpu, Gift, Layers3, Eye, Pencil, ClipboardCopy, LayoutGrid, List, Package, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ShieldCheck, Calendar, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { OptionsSelect, type SelectOption } from "@/components/ui/options-select";
import { useCrudBulkDelete, useCrudCreate, useCrudDelete, useCrudList, useCrudUpdate, useMyShops } from "@/lib/api/admin-crud";
import { BulkActionsToolbar, useBulkSelection } from "@/components/admin/bulk-actions";
import { createClient } from "@/lib/supabase/client";
import { buildCategoryTree, findLaptopCategory, findTemplateForCategory, getAncestors, getDescendantIds } from "@/lib/category-tree";
import { GiftProductPicker, type GiftProductLite } from "@/components/admin/gift-product-picker";
import { AIPasteBox, type ParseSuggestions, type ParseResult } from "@/components/admin/ai-paste-box";
import { SpecAutocompleteInput } from "@/components/admin/spec-autocomplete-input";
import { getSpecSuggestionsForField } from "@/lib/products/spec-suggestions";
import { buildAutoDescriptionHtml, buildAutoShortDescription } from "@/lib/products/auto-description";
import { Section } from "@/components/ui/section";
import { ConfirmDeleteDialog } from "@/components/admin/confirm-delete-dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProductCard, ProductCardSkeleton, type ProductCardData } from "./_components/product-card";
import { useVariantDraft } from "./_components/use-variant-draft";
import { buildCompactConfigName } from "./_components/variant-autofill";
import { ProductFilters, EMPTY_FILTER, type ProductFilterValue, type ProductGroup } from "./_components/products-filters";
import { ProductFilterChips } from "./_components/product-filter-chips";
import { ProductStatsCards } from "./_components/product-stats-cards";
import { useUrlFilters } from "./_components/use-url-filters";
import { PaginationBar } from "./_components/pagination-bar";
import { cn, formatCurrency } from "@/lib/utils";

type Product = {
  id: string;
  name: string;
  slug: string;
  status: string;
  brand_id: string | null;
  category_id: string | null;
  short_description: string | null;
  description: string | null;
  thumbnail_url: string | null;
  images?: string[] | null;
  tags: string[] | null;
  gift_product_ids?: string[];
  gifts?: Array<{ id: string; name: string; slug: string; thumbnail_url: string | null; status: string | null }>;
  variants_count?: number;
  total_stock?: number;
  primary_sku?: string | null;
  min_price?: number | null;
  created_at?: string | null;
};

type VariantInput = {
  id?: string;
  sku: string;
  name: string;
  selling_price: number;
  cost_price: number;
  weight?: number;
  is_active: boolean;
  initial_stock?: number;
  /**
   * Tồn kho hiện tại đọc từ stock_levels (theo kho đang chọn).
   * Chỉ dùng khi EDIT — để hiển thị & chỉnh sửa số lượng tồn của biến thể đã có.
   */
  stock_qty?: number;
  /** Tồn kho gốc lúc load — dùng để biết user có thực sự đổi số lượng hay không. */
  stock_original?: number;
};

type VariantRow = {
  id: string;
  product_id?: string | null;
  sku: string;
  name: string | null;
  selling_price: number | null;
  cost_price: number | null;
  is_active: boolean | null;
  specs: Record<string, unknown> | null;
};

type ApiListResponse<T> = {
  ok: boolean;
  data?: {
    items: T[];
  };
};

type SpecTemplate = {
  id: string;
  name: string;
  category_id: string | null;
  fields: Array<{ key: string; label?: string; type?: string }> | null;
};

type Warehouse = { id: string; name: string; code: string | null };

const TAG_SUGGESTIONS = ["gaming", "ultrabook", "văn phòng", "đồ họa", "mỏng nhẹ", "sinh viên", "intel", "amd"];

function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function withDateSuffix(base: string) {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${base}-${y}${m}${day}`;
}

function getErrorMessage(error: unknown) {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null) {
    const payload = error as { error?: { message?: string; fields?: Record<string, string[] | undefined>; requestId?: string } };
    const msg = payload.error?.message;
    const fieldMsg = Object.values(payload.error?.fields ?? {}).flat().filter(Boolean).join(" · ");
    const requestId = payload.error?.requestId;
    if (msg || fieldMsg || requestId) {
      return [msg, fieldMsg, requestId ? `requestId=${requestId}` : ""].filter(Boolean).join(" | ");
    }
  }
  return "Đã xảy ra lỗi";
}

export default function ProductsAdminPage() {
  // URL-synced filter state (shareable, bookmarkable)
  const { filters, setFilters, ready: filtersReady } = useUrlFilters();
  const search = filters.search;
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [open, setOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  // Tăng mỗi lần mở dialog — dùng làm `key` cho các Section bên trong
  // để buộc re-mount, đảm bảo `defaultOpen` được áp dụng lại từ đầu
  // (tránh việc user thu gọn Section ở lần mở trước thì lần sau vẫn đóng).
  const [dialogOpenNonce, setDialogOpenNonce] = useState(0);
  // ID sản phẩm đang chờ xác nhận xoá (cho grid view — không có trigger riêng).
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [status, setStatus] = useState("draft");
  const [brandId, setBrandId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [shortDesc, setShortDesc] = useState("");
  const [description, setDescription] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<{ file: File; localUrl: string }[]>([]);
  const [coverUrl, setCoverUrl] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [specTemplateId, setSpecTemplateId] = useState("");
  const [specValues, setSpecValues] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [selectedGifts, setSelectedGifts] = useState<GiftProductLite[]>([]);
  // Đánh dấu khi user đã sửa slug bằng tay → ngừng auto-generate từ tên
  const [slugTouched, setSlugTouched] = useState(false);
  // Giá bán nhanh — dùng khi sản phẩm đơn giản (balo, chuột...) không cần biến thể chi tiết
  const [quickPrice, setQuickPrice] = useState<number | "">("");
  // Cửa hàng đang thao tác — lấy từ tài khoản login (shop_staff). Kho sẽ lọc theo cửa hàng này.
  const [shopId, setShopId] = useState("");
  // Tồn kho ban đầu cho sản phẩm mới — sẽ ghi vào stock_levels sau khi tạo variant
  const [warehouseId, setWarehouseId] = useState("");
  const [quickStock, setQuickStock] = useState<number | "">("");
  // Tab cho ô mô tả chi tiết: chỉnh sửa HTML thô / xem preview render
  // Mặc định mở "preview" để user thấy ngay layout thật, click "Chỉnh sửa" khi cần soạn.
  const [descriptionTab, setDescriptionTab] = useState<"edit" | "preview">("preview");
  const [imageDragging, setImageDragging] = useState(false);

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    handleImageFiles(Array.from(files));
    e.target.value = "";
  };

  const handleImageFiles = (files: File[]) => {
    const imageFiles = files.filter((f) => f.type.startsWith("image/"));
    if (imageFiles.length === 0) return;

    const newFiles: { file: File; localUrl: string }[] = [];
    for (const file of imageFiles) {
      const localUrl = URL.createObjectURL(file);
      newFiles.push({ file, localUrl });
    }

    setSelectedFiles((prev) => [...prev, ...newFiles]);
    if (!coverUrl && newFiles.length > 0) {
      setCoverUrl(newFiles[0].localUrl);
    }
  };

  const onImageDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const onImageDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setImageDragging(true);
  };

  const onImageDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    // Only clear dragging if leaving the drop zone entirely
    if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as HTMLElement)) {
      setImageDragging(false);
    }
  };

  const onImageDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setImageDragging(false);
    const files = Array.from(e.dataTransfer.files);
    handleImageFiles(files);
  };

  // Variants in current form
  const [variants, setVariants] = useState<VariantInput[]>([]);
  // Đang tải tồn kho của các biến thể (để disable ô nhập trong lúc chờ)
  const [stockLoading, setStockLoading] = useState(false);

  // Dòng nhập biến thể mới — tự động điền từ thông tin đã nhập ở phần trên
  // (tên sản phẩm, giá bán nhanh, tồn kho nhanh) và từ biến thể vừa thêm.
  // Memo danh sách biến thể để `derived` trong hook không đổi identity mỗi
  // render (tránh effect sync chạy vô tận).
  const existingVariantsForDraft = useMemo(
    () =>
      variants.map((v) => ({
        sku: v.sku,
        name: v.name,
        selling_price: Number(v.selling_price) || 0,
        cost_price: Number(v.cost_price) || 0,
        initial_stock: Number(v.initial_stock) || 0,
      })),
    [variants],
  );
  const variantDraft = useVariantDraft({
    productName: name,
    productSlug: slug,
    quickPrice,
    quickStock,
    existingVariants: existingVariantsForDraft,
    specs: specValues,
  });
  const newSku = variantDraft.draft.sku;
  const newVarName = variantDraft.draft.name;
  const newSellingPrice = variantDraft.draft.sellingPrice;
  const newCostPrice = variantDraft.draft.costPrice;
  const newInitialStock = variantDraft.draft.initialStock;
  const setNewSku = (v: string) => variantDraft.setField("sku", v);
  const setNewVarName = (v: string) => variantDraft.setField("name", v);
  const setNewSellingPrice = (v: number) => variantDraft.setField("sellingPrice", v);
  const setNewCostPrice = (v: number) => variantDraft.setField("costPrice", v);
  const setNewInitialStock = (v: number) => variantDraft.setField("initialStock", v);

  // Queries & Mutations
  // Categories + Brands cần có sẵn TRƯỚC khi build filterParams, vì filter có thể
  // mở rộng category cha → tất cả hậu duệ (xem `getDescendantIds` bên dưới).
  const categoriesQuery = useCrudList<{ id: string; name: string; slug?: string | null; parent_id: string | null; position?: number | null }>("categories", { pageSize: 100 });
  const brandsQuery = useCrudList<{ id: string; name: string }>("brands", { pageSize: 100 });
  const categories = categoriesQuery.data?.items ?? [];
  const brands = brandsQuery.data?.items ?? [];

  const normCat = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();

  // Phân nhóm danh mục cho tab: Laptop, Linh kiện PC, Phụ kiện/Gear, Khác
  const categoryGroups = useMemo(() => {
    const groups: Record<ProductGroup, Set<string>> = {
      "": new Set(),
      laptop: new Set(),
      "pc-parts": new Set(),
      gear: new Set(),
      other: new Set(),
    };
    if (categories.length === 0) return groups;

    const pcPartsRoot = categories.find((c) => {
      const slug = normCat(c.slug ?? "");
      const name = normCat(c.name ?? "");
      return slug === "pc-parts" || slug === "linh-kien-pc" || name === "linh kien pc";
    });

    const laptopRootIds = categories
      .filter((c) => {
        const name = normCat(c.name ?? "");
        const slug = normCat(c.slug ?? "");
        return (
          (name.includes("laptop") ||
            slug.includes("laptop") ||
            name.includes("macbook") ||
            slug.includes("macbook") ||
            name.includes("ultrabook") ||
            slug.includes("ultrabook")) &&
          !name.includes("phu kien")
        );
      })
      .map((c) => c.id);

    const laptopIds = new Set<string>();
    for (const id of laptopRootIds) {
      for (const d of getDescendantIds(id, categories)) laptopIds.add(d);
    }
    const pcPartsIds = pcPartsRoot ? getDescendantIds(pcPartsRoot.id, categories) : new Set<string>();

    const gearKeywords = [
      "phu kien", "chuot", "ban phim", "man hinh", "tai nghe", "loa",
      "webcam", "balo", "tui", "gear", "gaming gear", "sac", "cap", "hub", "adapter",
    ];
    const gearIds = new Set<string>();
    for (const c of categories) {
      if (laptopIds.has(c.id) || pcPartsIds.has(c.id)) continue;
      const name = normCat(c.name ?? "");
      const slug = normCat(c.slug ?? "");
      if (
        gearKeywords.some(
          (k) =>
            name.includes(k) ||
            slug.includes(k.replace(/\s+/g, "-")) ||
            slug.includes(normCat(k).replace(/\s+/g, "-")),
        )
      ) {
        for (const d of getDescendantIds(c.id, categories)) gearIds.add(d);
      }
    }

    for (const id of laptopIds) if (!pcPartsIds.has(id)) groups.laptop.add(id);
    for (const id of pcPartsIds) groups["pc-parts"].add(id);
    for (const id of gearIds) if (!groups.laptop.has(id) && !groups["pc-parts"].has(id)) groups.gear.add(id);
    for (const c of categories) {
      if (!groups.laptop.has(c.id) && !groups["pc-parts"].has(c.id) && !groups.gear.has(c.id)) {
        groups.other.add(c.id);
      }
    }
    return groups;
  }, [categories]);

  // Lọc tự động được serialize thành query param qua useCrudList (filters: { status, brand_id, category_id })
  // Khi chọn 1 category (cha hoặc con), tự động mở rộng thành tất cả hậu duệ (kể cả chính nó).
  // Nếu không chọn category cụ thể nhưng đang ở 1 tab nhóm, áp dụng toàn bộ danh mục của nhóm đó.
  const filterParams = useMemo(
    () => {
      const activeGroup = (filters.group || "laptop") as Exclude<ProductGroup, "">;
      // Expand category cha → tất cả descendants (bao gồm cả chính nó)
      let categoryIdInFilter: string | undefined;
      if (filters.categoryId && categories.length > 0) {
        const allIds = getDescendantIds(filters.categoryId, categories);
        if (allIds.size > 1) {
          categoryIdInFilter = [...allIds].join(",");
        } else {
          categoryIdInFilter = undefined;
        }
      } else if (!filters.categoryId && activeGroup) {
        const groupIds = categoryGroups[activeGroup];
        if (groupIds && groupIds.size > 0) {
          categoryIdInFilter = [...groupIds].join(",");
        }
      }
      return {
        search: filters.search || undefined,
        page,
        pageSize: 20,
        sort: filters.sort || "created_at:desc",
        filters: {
          status: filters.status || undefined,
          brand_id: filters.brandId || undefined,
          ...(filters.categoryId
            ? categoryIdInFilter
              ? { category_id__in: categoryIdInFilter }
              : { category_id: filters.categoryId }
            : categoryIdInFilter
              ? { category_id__in: categoryIdInFilter }
              : {}),
        },
      };
    },
    [filters, page, categories, categoryGroups],
  );
  // Chờ categories tải xong trước khi gọi products để luôn có đúng category_id__in của tab (tránh tải trộn tất cả nhóm)
  const productsQuery = useCrudList<Product>("products", filterParams, !categoriesQuery.isLoading);
  // 3 query phụ chỉ để lấy count theo status — pageSize: 1, nặng không đáng kể do React Query cache 5 phút
  const activeCountQuery = useCrudList<{ id: string }>("products", {
    pageSize: 1,
    filters: { status: "active" },
  });
  const draftCountQuery = useCrudList<{ id: string }>("products", {
    pageSize: 1,
    filters: { status: "draft" },
  });
  const archivedCountQuery = useCrudList<{ id: string }>("products", {
    pageSize: 1,
    filters: { status: "archived" },
  });
  const specTemplatesQuery = useCrudList<SpecTemplate>("spec-templates", { pageSize: 100 }, open);
  const myShopsQuery = useMyShops();
  // Kho lọc theo cửa hàng đang chọn — chỉ gọi khi đã có shopId để tránh gọi trùng 2 lần.
  const warehousesQuery = useCrudList<Warehouse>(
    "warehouses",
    {
      pageSize: 100,
      filters: { shop_id: shopId },
    },
    Boolean(shopId),
  );

  const createProduct = useCrudCreate<Product, Record<string, unknown>>("products");
  const updateProduct = useCrudUpdate<Product, Record<string, unknown>>("products");
  const deleteProduct = useCrudDelete("products");
  const bulkDeleteProducts = useCrudBulkDelete("products");
  const createVariant = useCrudCreate<Record<string, unknown>, Record<string, unknown>>("product-variants");
  const updateVariant = useCrudUpdate<Record<string, unknown>, Record<string, unknown>>("product-variants");
  const deleteVariant = useCrudDelete("product-variants");
  const bulkDeleteVariants = useCrudBulkDelete("product-variants");
  const selection = useBulkSelection();

  const activeProducts = productsQuery.data?.items ?? [];
  const pageIds = useMemo(() => activeProducts.map((p) => p.id), [activeProducts]);
  const allOnPageSelected = pageIds.length > 0 && pageIds.every((id: string) => selection.isSelected(id));
  const someOnPageSelected = pageIds.some((id: string) => selection.isSelected(id));

  // Khi filter thay đổi (ngoài page), reset về trang 1
  useEffect(() => {
    setPage(1);
  }, [filters.status, filters.brandId, filters.categoryId, filters.sort, filters.search, filters.group]);

  async function handleBulkDeleteProducts() {
    const ids = selection.array;
    if (ids.length === 0) return;
    try {
      const result = await bulkDeleteProducts.mutateAsync(ids);
      const deletedCount = result.deleted?.length ?? 0;
      const archivedCount = result.archived?.length ?? 0;
      const failedCount = result.failed?.length ?? 0;
      if (deletedCount === 0 && archivedCount === 0 && failedCount > 0) {
        const firstReason = result.failed[0]?.reason ?? "unknown";
        toast.error(`Không xoá/lưu trữ được sản phẩm nào (${firstReason})`);
      } else {
        const parts: string[] = [];
        if (deletedCount > 0) parts.push(`xoá ${deletedCount}`);
        if (archivedCount > 0) parts.push(`lưu trữ ${archivedCount}`);
        if (failedCount > 0) parts.push(`lỗi ${failedCount}`);
        const summary = parts.length > 0 ? parts.join(", ") : "không thay đổi";
        if (failedCount === 0) {
          toast.success(`Đã ${summary} sản phẩm`);
        } else {
          toast.warning(`Đã ${summary} sản phẩm`);
        }
      }
      selection.clear();
    } catch (e: unknown) {
      const msg =
        e && typeof e === "object" && "error" in e
          ? (e as { error?: { message?: string } }).error?.message
          : e instanceof Error
            ? e.message
            : "Có lỗi xảy ra";
      toast.error(msg || "Có lỗi xảy ra");
    }
  }
  // brands + categories đã được khai báo ở trên (cần sớm cho filterParams).

  // ── Default: mở trang lần đầu (URL không có group/category) → tab Laptop ──
  const defaultGroupAppliedRef = useRef(false);
  useEffect(() => {
    if (defaultGroupAppliedRef.current) return;
    if (!filtersReady) return;
    if (filters.group || filters.categoryId) {
      defaultGroupAppliedRef.current = true;
      return;
    }
    defaultGroupAppliedRef.current = true;
    setFilters({ ...filters, group: "laptop" });
  }, [filtersReady, filters, setFilters]);

  const specTemplates = specTemplatesQuery.data?.items ?? [];
  const myShops = useMemo(() => myShopsQuery.data ?? [], [myShopsQuery.data]);
  const warehouses = useMemo(() => warehousesQuery.data?.items ?? [], [warehousesQuery.data]);
  const currentTemplate = specTemplates.find((t) => t.id === specTemplateId);
  const templateFields = currentTemplate?.fields ?? [];

  // Gom giá trị thông số động từ các sản phẩm/biến thể hiện có để gợi ý thêm ngoài danh sách gán cứng
  const dynamicSpecsByKey = useMemo(() => {
    const map: Record<string, string[]> = {};
    const collect = (specs: Record<string, unknown> | null | undefined) => {
      if (!specs || typeof specs !== "object") return;
      for (const [k, v] of Object.entries(specs)) {
        if (typeof v !== "string" || !v.trim()) continue;
        (map[k] ??= []).push(v.trim());
      }
    };
    for (const p of activeProducts) {
      collect((p as Product & { specs?: Record<string, unknown> | null }).specs);
    }
    for (const v of variants) {
      collect((v as VariantInput & { specs?: Record<string, unknown> | null }).specs);
    }
    return map;
  }, [activeProducts, variants]);

  const brandMap = useMemo(() => new Map(brands.map((b) => [b.id, b.name])), [brands]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  // Số mục con đang được mở rộng khi chọn 1 category (trừ chính cha).
  // Hiển thị trên chip "Danh mục: ..." để user biết filter đã gộp cả cây con.
  const categoryChildCount = useMemo(() => {
    if (!filters.categoryId || categories.length === 0) return 0;
    const allIds = getDescendantIds(filters.categoryId, categories);
    return Math.max(0, allIds.size - 1);
  }, [filters.categoryId, categories]);
  // Ưu tiên sản phẩm còn hàng (total_stock > 0) và mới nhất lên trên; sản phẩm hết hàng (= 0) đẩy xuống dưới
  const sortedProducts = useMemo(() => {
    const hasStock = (prod: Product) => (prod.total_stock ?? 0) > 0;
    const isAvailable = (prod: Product) => prod.status === "active" && hasStock(prod);
    const createdTime = (prod: Product) => {
      const t = prod.created_at ? Date.parse(prod.created_at) : 0;
      return Number.isFinite(t) ? t : 0;
    };

    return [...activeProducts].sort((a, b) => {
      const aAvail = isAvailable(a) ? 1 : 0;
      const bAvail = isAvailable(b) ? 1 : 0;
      if (aAvail !== bAvail) return bAvail - aAvail;

      const aStock = hasStock(a) ? 1 : 0;
      const bStock = hasStock(b) ? 1 : 0;
      if (aStock !== bStock) return bStock - aStock;

      const dt = createdTime(b) - createdTime(a);
      if (dt !== 0) return dt;

      return a.name.localeCompare(b.name, "vi");
    });
  }, [activeProducts]);

  // Cây danh mục để dropdown có thụt lề cha-con
  const categoryTree = useMemo(() => buildCategoryTree(categories), [categories]);

  // Options cho các OptionsSelect (danh mục / thương hiệu / spec template)
  const categoryOptions = useMemo<SelectOption[]>(
    () => categoryTree.map((c) => ({ value: c.id, label: c.name, depth: c.depth })),
    [categoryTree],
  );

  const currentGroup = (filters.group || "laptop") as ProductGroup;
  const filteredCategoryOptions = useMemo<SelectOption[]>(() => {
    const allowed = categoryGroups[currentGroup as Exclude<ProductGroup, "">] ?? null;
    if (!allowed || allowed.size === 0) return categoryOptions;
    return categoryTree.filter((c) => allowed.has(c.id)).map((c) => ({ value: c.id, label: c.name, depth: c.depth }));
  }, [categoryGroups, currentGroup, categoryOptions, categoryTree]);

  const activeTab = useMemo<ProductGroup>(() => {
    if (filters.group) return filters.group as ProductGroup;
    if (filters.categoryId) {
      if (categoryGroups.laptop.has(filters.categoryId)) return "laptop";
      if (categoryGroups["pc-parts"].has(filters.categoryId)) return "pc-parts";
      if (categoryGroups.gear.has(filters.categoryId)) return "gear";
      return "other";
    }
    return "laptop";
  }, [filters.group, filters.categoryId, categoryGroups]);
  const brandOptions = useMemo<SelectOption[]>(
    () => brands.map((b) => ({ value: b.id, label: b.name })),
    [brands],
  );
  const specTemplateOptions = useMemo<SelectOption[]>(
    () => specTemplates.map((t) => ({ value: t.id, label: t.name })),
    [specTemplates],
  );
  const shopOptions = useMemo<SelectOption[]>(
    () => myShops.map((s) => ({ value: s.id, label: s.name, keywords: s.code ?? "" })),
    [myShops],
  );
  const warehouseOptions = useMemo<SelectOption[]>(
    () => warehouses.map((w) => ({ value: w.id, label: w.name, keywords: w.code ?? "" })),
    [warehouses],
  );

  // Tự chọn cửa hàng đầu tiên của user khi load xong (nếu chưa chọn).
  useEffect(() => {
    if (!shopId && myShops.length > 0) setShopId(myShops[0].id);
  }, [shopId, myShops]);

  // Khi đổi cửa hàng (hoặc kho load lại theo shop), tự chọn kho đầu tiên nếu kho hiện tại
  // không còn thuộc danh sách. Chỉ chạy khi đang tạo mới để tránh ghi đè lúc edit.
  useEffect(() => {
    if (editingProduct) return;
    if (warehouses.length === 0) return;
    if (!warehouseId || !warehouses.some((w) => w.id === warehouseId)) {
      setWarehouseId(warehouses[0].id);
    }
  }, [warehouses, warehouseId, editingProduct]);

  // Template kế thừa từ cây danh mục (nếu category con không có template riêng, lấy của cha)
  const inheritedTemplate = useMemo(
    () => findTemplateForCategory(categoryId || null, specTemplates, categories),
    [categoryId, specTemplates, categories],
  );

  // Tìm mẫu thông số "Laptop Cũ Like New" làm mặc định khi thêm sản phẩm mới.
  const findDefaultLikeNewTemplate = (templates: SpecTemplate[]) =>
    templates.find((t) => /like\s*new/i.test(t.name)) ??
    templates.find((t) => /laptop/i.test(t.name));

  // Khi chỉnh sửa, nếu danh mục chưa gắn template thì tự đối chiếu theo các key thông số đã có
  const findBestTemplateBySpecs = (templates: SpecTemplate[], values: Record<string, string>) => {
    const filledKeys = new Set(
      Object.entries(values)
        .filter(([, v]) => typeof v === "string" && v.trim().length > 0)
        .map(([k]) => k),
    );
    if (filledKeys.size === 0) return undefined;
    let best: SpecTemplate | undefined;
    let bestScore = 0;
    for (const tpl of templates) {
      const score = (tpl.fields ?? []).reduce(
        (acc, f) => acc + (filledKeys.has(f.key) ? 1 : 0),
        0,
      );
      if (score > bestScore) {
        bestScore = score;
        best = tpl;
      }
    }
    return best;
  };

  // Khi mở dialog edit/create, spec_templates có thể chưa load xong tại thời điểm mở.
  // Effect này theo dõi specTemplates + categoryId + specValues → auto chọn template phù hợp nếu user chưa chọn.
  useEffect(() => {
    if (!open || specTemplateId || specTemplates.length === 0) return;
    if (!editingProduct) {
      const likeNew = findDefaultLikeNewTemplate(specTemplates);
      const inherited = categoryId ? findTemplateForCategory(categoryId, specTemplates, categories) : undefined;
      const target = likeNew ?? inherited;
      if (target) setSpecTemplateId(target.id);
      return;
    }
    const inherited = categoryId ? findTemplateForCategory(categoryId, specTemplates, categories) : undefined;
    const bySpecs = findBestTemplateBySpecs(specTemplates, specValues);
    const fallback = findDefaultLikeNewTemplate(specTemplates);
    const target = inherited ?? bySpecs ?? fallback;
    if (target) setSpecTemplateId(target.id);
  }, [open, editingProduct, categoryId, specTemplateId, specTemplates, categories, specValues]);

  // Biến thể hiện tại (ref) — để effect nạp tồn kho luôn đọc được danh sách mới nhất
  // mà không cần đưa `variants` vào deps (tránh nạp lại mỗi lần user sửa 1 ô).
  const variantsRef = useRef<VariantInput[]>([]);
  useEffect(() => {
    variantsRef.current = variants;
  }, [variants]);

  // Khi đang EDIT và user đổi kho → nạp lại tồn kho của các biến thể trong kho mới,
  // để số liệu hiển thị khớp với kho đang thao tác.
  useEffect(() => {
    if (!open || !editingProduct || !warehouseId) return;
    const ids = variantsRef.current.map((v) => v.id).filter((id): id is string => Boolean(id));
    if (ids.length === 0) return;
    void loadVariantStock(ids, warehouseId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingProduct, warehouseId]);

  // Đường dẫn category cha → con (chuỗi "Laptop / Laptop Gaming") để hiển thị gợi ý kế thừa
  const inheritedFromName = useMemo(() => {
    if (!inheritedTemplate || !inheritedTemplate.category_id || !categoryId) return null;
    if (inheritedTemplate.category_id === categoryId) return null; // cùng cấp, không phải kế thừa
    const cat = categories.find((c) => c.id === inheritedTemplate.category_id);
    return cat?.name ?? null;
  }, [inheritedTemplate, categoryId, categories]);

  const imagePreviews = Array.from(
    new Set([
      ...(thumbnailUrl ? [thumbnailUrl] : []),
      ...existingImages,
      ...selectedFiles.map((item) => item.localUrl),
    ]),
  );

  /**
   * Đọc tồn kho hiện tại của các biến thể trong 1 kho.
   * Ghi kết quả vào state `variants` (stock_qty + stock_original) để so sánh
   * xem user có thực sự thay đổi số lượng hay không.
   */
  const loadVariantStock = async (variantIds: string[], whId: string) => {
    if (variantIds.length === 0 || !whId) return;
    setStockLoading(true);
    try {
      const res = await fetch(
        `/api/v1/stock-levels?warehouse_id=${encodeURIComponent(whId)}&product_variant_id__in=${encodeURIComponent(variantIds.join(","))}`,
      );
      const json = await res.json();
      if (!res.ok || !json?.ok) throw new Error(json?.error?.message ?? "Không đọc được tồn kho");
      const rows = (json.data?.items ?? []) as { product_variant_id: string; available_qty: number | null }[];
      const map = new Map<string, number>();
      for (const r of rows) map.set(r.product_variant_id, Number(r.available_qty ?? 0));
      setVariants((prev) =>
        prev.map((v) => {
          if (!v.id) return v;
          const qty = map.get(v.id) ?? 0;
          return { ...v, stock_qty: qty, stock_original: qty };
        }),
      );
    } catch {
      // Không đọc được tồn kho → để các ô nhập ở trạng thái 0, vẫn ghi được khi lưu.
      setVariants((prev) =>
        prev.map((v) => (v.id ? { ...v, stock_qty: v.stock_qty ?? 0, stock_original: v.stock_original ?? 0 } : v)),
      );
    } finally {
      setStockLoading(false);
    }
  };

  /**
   * Ghi tồn kho của các biến thể đã tồn tại (chỉ ghi những cái thực sự thay đổi).
   * Dùng endpoint adjust vì nó upsert theo (warehouse_id, product_variant_id).
   */
  const saveVariantStock = async (
    list: { id?: string; sku: string; stock_qty?: number; stock_original?: number }[],
    whId: string,
  ): Promise<string[]> => {
    if (!whId) return [];
    const targets = list.filter(
      (v) => v.id && v.stock_qty !== undefined && v.stock_qty !== v.stock_original,
    );
    if (targets.length === 0) return [];

    const errors: string[] = [];
    await Promise.all(
      targets.map(async (v) => {
        try {
          const res = await fetch("/api/v1/stock-levels/adjust", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              warehouse_id: whId,
              product_variant_id: v.id,
              available_qty: Math.max(0, Number(v.stock_qty) || 0),
            }),
          });
          if (!res.ok) {
            const payload = await res.json().catch(() => null);
            throw new Error(payload?.error?.message ?? `Không ghi được tồn kho cho ${v.sku}`);
          }
        } catch (e) {
          errors.push(e instanceof Error ? e.message : `Không ghi được tồn kho cho ${v.sku}`);
        }
      }),
    );
    return errors;
  };

  // Populate form for Editing
  const startEdit = async (prod: Product) => {
    setEditingProduct(prod);
    setName(prod.name ?? "");
    setSlug(prod.slug ?? "");
    setStatus(prod.status ?? "draft");
    setBrandId(prod.brand_id ?? "");
    setCategoryId(prod.category_id ?? "");
    // Đặt template kế thừa ngay (nếu data có sẵn). Nếu specTemplates còn đang loading,
    // useEffect bên dưới sẽ fill sau khi list tải xong.
    const inheritedNow = findTemplateForCategory(prod.category_id ?? null, specTemplates, categories);
    setSpecTemplateId(inheritedNow?.id ?? "");
    setSpecValues({});
    setShortDesc(prod.short_description ?? "");
    setDescription(prod.description ?? "");
    setThumbnailUrl(prod.thumbnail_url ?? "");
    setCoverUrl(prod.thumbnail_url ?? "");
    setExistingImages(
      Array.isArray(prod.images) && prod.images.length > 0
        ? prod.images
        : prod.thumbnail_url
          ? [prod.thumbnail_url]
          : [],
    );
    setSelectedFiles([]);
    setTagsInput(prod.tags ? prod.tags.join(", ") : "");
    setSelectedGifts(
      (prod.gifts ?? []).map((g) => ({
        id: g.id,
        name: g.name,
        slug: g.slug,
        thumbnail_url: g.thumbnail_url,
        status: g.status,
      })),
    );
    setSlugTouched(true); // khi edit, slug đã có sẵn → không auto-overwrite từ name
    setQuickPrice("");
    setQuickStock("");
    // Giữ kho đang chọn để đọc/ghi tồn kho của biến thể (nếu chưa chọn thì lấy kho đầu tiên).
    if (!warehouseId && warehouses.length > 0) setWarehouseId(warehouses[0].id);

    // Fetch existing variants of this product
    try {
      const response = await fetch(`/api/v1/product-variants?product_id=${prod.id}`);
      const resData = (await response.json()) as ApiListResponse<VariantRow>;
      if (resData.ok && resData.data) {
        const activeItems = resData.data.items.filter((v) => v.is_active !== false);
        const mapped = activeItems.map((v) => ({
          id: v.id,
          sku: v.sku,
          name: v.name ?? "",
          selling_price: v.selling_price ?? 0,
          cost_price: v.cost_price ?? 0,
          is_active: v.is_active ?? true,
        }));
        setVariants(mapped);
        // Tồn kho được nạp bởi effect (đọc stock_levels theo kho đang chọn).
        const firstSpecs = activeItems.find((v) => v.specs && typeof v.specs === "object")?.specs;
        if (firstSpecs && typeof firstSpecs === "object") {
          const normalized = Object.fromEntries(
            Object.entries(firstSpecs).map(([k, v]) => [k, v == null ? "" : String(v)]),
          );
          setSpecValues(normalized);
        }
      }
    } catch {
      setVariants([]);
    }
    setDialogOpenNonce((n) => n + 1);
    setOpen(true);
  };

  const startCreate = () => {
    setEditingProduct(null);
    setName("");
    setSlug("");
    setStatus("active");
    setBrandId("");
    setCategoryId("");
    setSpecTemplateId("");
    setSpecValues({});
    setShortDesc("");
    setDescription("");
    setThumbnailUrl("");
    setCoverUrl("");
    setExistingImages([]);
    setSelectedFiles([]);
    setTagsInput("");
    setSelectedGifts([]);
    setSlugTouched(false);
    setQuickPrice("");
    setQuickStock(1);
    // Cửa hàng + kho: auto chọn cửa hàng của user rồi kho đầu tiên (qua useEffect).
    // Nếu shop đã được set sẵn thì giữ nguyên; kho để effect đồng bộ theo shop.
    if (!shopId) setShopId(myShops[0]?.id ?? "");
    setWarehouseId(warehouses[0]?.id ?? "");
    setVariants([]);

    // ── Default khi tạo mới: prefill "Laptop" + mẫu thông số "Laptop Cũ Like New" ──
    // Tất cả Section trong dialog đều mở sẵn (defaultOpen) để admin điền
    // thẳng, không phải click mở từng mục.
    const laptopCat = findLaptopCategory(categories);
    if (laptopCat) {
      setCategoryId(laptopCat.id);
    }
    const likeNewTpl = findDefaultLikeNewTemplate(specTemplates);
    const inherited = laptopCat
      ? findTemplateForCategory(laptopCat.id, specTemplates, categories)
      : undefined;
    const defaultTpl = likeNewTpl ?? inherited;
    if (defaultTpl) {
      setSpecTemplateId(defaultTpl.id);
    }

    setDialogOpenNonce((n) => n + 1);
    setOpen(true);
  };

  const applyAISuggestions = (result: ParseResult, groupIdx: number) => {
    const group = result.groups[groupIdx];
    if (!group) return;
    const s = group.base;

    if (s.name) setName(s.name);
    if (s.slug) {
      const existed = activeProducts.some((p) => p.slug === s.slug && p.id !== editingProduct?.id);
      setSlug(existed ? withDateSuffix(s.slug) : s.slug);
      setSlugTouched(true);
    }
    if (s.brand_id) setBrandId(s.brand_id);
    if (s.category_id) {
      setCategoryId(s.category_id);
    }
    // Ưu tiên template AI chọn; nếu AI không chọn được nhưng có category → kế thừa
    if (s.spec_template_id) {
      setSpecTemplateId(s.spec_template_id);
    } else if (s.category_id) {
      const inherited = findTemplateForCategory(s.category_id, specTemplates, categories);
      if (inherited) setSpecTemplateId(inherited.id);
    }
    if (s.short_description) setShortDesc(s.short_description);
    if (s.description) {
      // AI trả về HTML đầy đủ các section. Loại bỏ wrap ```html``` nếu có.
      const cleaned = s.description
        .trim()
        .replace(/^```(?:html)?\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
      setDescription(cleaned);
      setDescriptionTab("preview");
    }
    // Gộp nhóm nhu cầu (need_tags, slug chuẩn) + tags thường vào 1 danh sách, need_tags đứng trước.
    {
      const merged: string[] = [];
      for (const t of [...(s.need_tags ?? []), ...(s.tags ?? [])]) {
        const v = t.trim();
        if (v && !merged.includes(v)) merged.push(v);
      }
      if (merged.length) setTagsInput(merged.join(", "));
    }
    if (s.specs && Object.keys(s.specs).length) {
      setSpecValues((prev) => ({ ...prev, ...s.specs }));
    }
    // Bảo hành: AI trả về warranty_months top-level → auto map sang spec key 'warranty'
    // (hoặc 'bao_hanh' nếu template dùng tiếng Việt). Form spec sẽ hiển thị "3 tháng".
    if (s.warranty_months != null && s.warranty_months > 0) {
      setSpecValues((prev) => ({
        ...prev,
        warranty: prev.warranty || `${s.warranty_months} tháng`,
        bao_hanh: prev.bao_hanh || `${s.warranty_months} tháng`,
      }));
    }
    // ── Auto-fill variants từ group ──────────────────────────────────────
    // Group có variant_count > 1 → tạo nhiều variant (mỗi option 1 variant).
    // Group có 1 phần tử → fallback như cũ: tạo 1 variant "Mặc định" với giá group.
    if (!editingProduct) {
      if (group.variant_count > 1 && group.variants.length > 1) {
        const newVariants = group.variants.map((v) => ({
          sku: v.sku,
          name: v.variant_name || "Mặc định",
          selling_price: v.selling_price ?? 0,
          cost_price: v.cost_price ?? Math.round((v.selling_price ?? 0) * 0.85),
          is_active: true,
          initial_stock: 1,
        }));
        setVariants(newVariants);
        // Giá nhanh = giá variant đầu tiên
        if (group.variants[0].selling_price != null) {
          setQuickPrice(group.variants[0].selling_price);
        }
      } else if (s.selling_price != null && s.selling_price > 0) {
        setQuickPrice(s.selling_price);
        if (variants.length === 0) {
          const defaultSku = s.name ? slugify(s.name).toUpperCase() : "VAR-DEFAULT";
          setVariants([
            {
              sku: defaultSku,
              name: "Mặc định",
              selling_price: s.selling_price,
              cost_price: Math.round(s.selling_price * 0.85),
              is_active: true,
              initial_stock: 1,
            },
          ]);
        }
      }
    } else if (s.selling_price != null && s.selling_price > 0) {
      // Edit mode: chỉ update quickPrice, không động đến variants hiện có
      setQuickPrice(s.selling_price);
    }
    if (s.gift_products?.length) {
      setSelectedGifts((prev) => {
        const ids = new Set(prev.map((g) => g.id));
        const merged = [...prev];
        for (const g of s.gift_products) {
          if (!ids.has(g.id)) merged.push(g);
        }
        return merged;
      });
    }
    setStatus("active");
  };

  const addVariantToForm = () => {
    if (!newSku) {
      toast.error("Vui lòng nhập SKU");
      return;
    }
    setVariants((prev) => [
      ...prev,
      {
        sku: newSku,
        name: newVarName || variantDraft.derived.name || "Mặc định",
        selling_price: Number(newSellingPrice) || 0,
        cost_price: Number(newCostPrice) || 0,
        is_active: true,
        initial_stock: Number(newInitialStock) || 0,
      },
    ]);
    // Reset dòng nhập: SKU kế tiếp + giá vốn/tồn kho kế thừa biến thể vừa thêm,
    // để thêm biến thể tiếp theo chỉ cần sửa phần phân biệt.
    variantDraft.reset();
  };

  const setAsThumbnail = (url: string) => {
    setCoverUrl(url);
  };

  const removeUploadedImage = (url: string) => {
    // Ảnh mới (blob URL) — xoá khỏi selectedFiles
    const isNewFile = selectedFiles.some((f) => f.localUrl === url);
    if (isNewFile) {
      setSelectedFiles((prev) => {
        const target = prev.find((f) => f.localUrl === url);
        if (target) URL.revokeObjectURL(target.localUrl);
        return prev.filter((f) => f.localUrl !== url);
      });
    } else {
      // Ảnh cũ (remote URL) — xoá khỏi existingImages
      setExistingImages((prev) => prev.filter((img) => img !== url));
      // Nếu là thumbnail hiện tại → xoá luôn thumbnailUrl
      if (thumbnailUrl === url) setThumbnailUrl("");
    }

    // Nếu đang là ảnh đại diện → chọn ảnh đầu tiên còn lại làm cover
    if (coverUrl === url) {
      const remaining = [
        ...existingImages.filter((img) => img !== url),
        ...selectedFiles.filter((f) => f.localUrl !== url).map((f) => f.localUrl),
      ];
      setCoverUrl(remaining[0] ?? "");
    }
  };

  const removeVariantFromForm = async (index: number, varId?: string) => {
    if (varId && editingProduct) {
      if (!confirm("Bạn có chắc chắn muốn xoá biến thể này khỏi hệ thống?")) {
        return;
      }
      try {
        const res = (await deleteVariant.mutateAsync(varId)) as { id?: string; archived?: boolean } | undefined;
        if (res?.archived) {
          toast.success("Biến thể đã có lịch sử kho/đơn hàng → đã ẩn (ngừng bán) và đặt tồn về 0");
        } else {
          toast.success("Đã xoá biến thể");
        }
        setVariants((prev) => prev.filter((_, i) => i !== index));
      } catch (err) {
        toast.error(getErrorMessage(err));
      }
      return;
    }
    setVariants((prev) => prev.filter((_, i) => i !== index));
  };

  /** Reset form fields sau khi lưu thành công (dùng khi "Lưu & thêm tiếp"). */
  const resetProductForm = () => {
    setName("");
    setSlug("");
    setStatus("active");
    setBrandId("");
    setCategoryId("");
    setSpecTemplateId("");
    setSpecValues({});
    setShortDesc("");
    setDescription("");
    setThumbnailUrl("");
    setCoverUrl("");
    setExistingImages([]);
    setSelectedFiles([]);
    setTagsInput("");
    setSelectedGifts([]);
    setSlugTouched(false);
    setQuickPrice("");
    setQuickStock(1);
    // Kho giữ nguyên, chỉ reset variants
    setVariants([]);
    // Bỏ dấu vết chỉnh sửa tay để dòng nhập biến thể được tự động điền lại
    variantDraft.clearManualEdits();
    // Reset mô tả tab về preview
    setDescriptionTab("preview");
    // Revoke any remaining preview URLs
    for (const item of selectedFiles) {
      URL.revokeObjectURL(item.localUrl);
    }
  };

  const handleSave = async (addAnother = false) => {
    if (!name || !slug) {
      toast.error("Vui lòng điền Tên và Slug sản phẩm");
      return;
    }

    // Tạo mới → chạy ngầm: reset form/đóng dialog ngay, request tiếp tục ở background.
    // (Closure của lần render này đã giữ snapshot toàn bộ state form nên reset không ảnh hưởng.)
    const background = !editingProduct;
    const bgToastId = background ? toast.loading(`Đang lưu "${name}"...`) : undefined;
    if (background) {
      if (addAnother) {
        resetProductForm();
        setSelectedFiles([]);
      } else {
        setOpen(false);
      }
    }

    try {
      let finalThumbnail = thumbnailUrl;
      const uploadedMap = new Map<string, string>();

      if (selectedFiles.length > 0) {
        if (!background) setUploading(true);
        const supabase = createClient();

        for (const item of selectedFiles) {
          const fileExt = item.file.name.split(".").pop();
          const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${fileExt}`;
          const filePath = `products/${fileName}`;

          const { error } = await supabase.storage.from("product-images").upload(filePath, item.file, {
            cacheControl: "3600",
            upsert: false,
          });
          if (error) throw new Error(`Lỗi tải ảnh ${item.file.name}: ${error.message}`);

          const { data } = supabase.storage.from("product-images").getPublicUrl(filePath);
          uploadedMap.set(item.localUrl, data.publicUrl);
        }
      }

      if (coverUrl) {
        finalThumbnail = uploadedMap.get(coverUrl) ?? coverUrl;
      }

      // Gallery: ảnh remote đã có + ảnh vừa upload (resolve từ localUrl → publicUrl).
      // Đưa ảnh đại diện (thumbnail) lên đầu, loại trùng.
      const uploadedUrls = selectedFiles
        .map((item) => uploadedMap.get(item.localUrl))
        .filter((u): u is string => Boolean(u));
      const galleryImages = Array.from(
        new Set(
          [finalThumbnail, ...existingImages, ...uploadedUrls].filter(
            (u): u is string => Boolean(u),
          ),
        ),
      );

      // Nếu bỏ trống mô tả ngắn / mô tả chi tiết → tự tạo mô tả cơ bản từ thông số máy
      const autoDescInput = {
        name,
        brandName: brandId ? brandMap.get(brandId) : null,
        categoryName: categoryId ? categoryMap.get(categoryId) : null,
        specs: specValues,
        templateFields,
        giftNames: selectedGifts.map((g) => g.name),
      };
      const finalShortDesc = shortDesc.trim() || buildAutoShortDescription(autoDescInput) || null;
      const finalDescription = description.trim() || buildAutoDescriptionHtml(autoDescInput) || null;

      const productPayload = {
        name,
        slug,
        status,
        brand_id: brandId || null,
        category_id: categoryId || null,
        short_description: finalShortDesc,
        description: finalDescription,
        thumbnail_url: finalThumbnail || null,
        images: galleryImages.length > 0 ? galleryImages : null,
        tags: tagsInput ? tagsInput.split(",").map((t) => t.trim()).filter(Boolean) : null,
        gift_product_ids: selectedGifts.map((g) => g.id),
      };

      let savedProduct: Product;
      if (editingProduct) {
        savedProduct = await updateProduct.mutateAsync({ id: editingProduct.id, input: productPayload });
        toast.success("Đã cập nhật sản phẩm thành công");
      } else {
        savedProduct = await createProduct.mutateAsync(productPayload);
      }

      // Nếu user KHÔNG thêm variant thủ công nhưng có nhập Giá nhanh,
      // tự tạo 1 variant mặc định (chỉ khi đang tạo mới — edit thì giữ nguyên)
      const variantsToSave =
        variants.length === 0 && !editingProduct && quickPrice !== "" && Number(quickPrice) > 0
          ? [
            {
              sku: slug || `SKU-${Date.now()}`,
              name: buildCompactConfigName(name, specValues),
              selling_price: Number(quickPrice),
              cost_price: 0,
              is_active: true,
              initial_stock: quickStock === "" ? 0 : Number(quickStock),
            } as VariantInput,
          ]
          : variants;

      // Save variants song song cho nhanh — giữ tham chiếu (variant gốc, kết quả) để adjust stock sau
      const variantResults = await Promise.all(
        variantsToSave.map(async (variant) => {
          const variantPayload = {
            product_id: savedProduct.id,
            sku: variant.sku,
            name: variant.name,
            selling_price: Number(variant.selling_price),
            cost_price: Number(variant.cost_price),
            is_active: variant.is_active,
            // Specs chung của sản phẩm — chỉ gắn khi user CÓ điền và chỉ cho variant không có specs riêng
            specs: Object.keys(specValues).length ? specValues : undefined,
          };
          const saved = variant.id
            ? await updateVariant.mutateAsync({ id: variant.id, input: variantPayload })
            : await createVariant.mutateAsync(variantPayload);
          return { variant, saved };
        }),
      );

      // Ghi tồn kho:
      //  - Tạo mới: ghi `initial_stock` của các variant mới vào kho đã chọn.
      //  - Edit: ghi `stock_qty` của các variant ĐÃ tồn tại nếu số lượng thực sự thay đổi.
      if (warehouseId) {
        const stockErrors: string[] = [];

        // (1) Variant mới — chỉ có khi đang tạo product (chưa có id trong DB).
        const newVariantTasks = variantResults
          .map(({ variant, saved }) => {
            if (variant.id) return null; // đã tồn tại → xử lý ở nhánh (2)
            const qty = Number(variant.initial_stock) || 0;
            if (qty <= 0) return null;
            const savedRecord = saved as Record<string, unknown> | undefined;
            const variantId = savedRecord?.id as string | undefined;
            if (!variantId) return null;
            return fetch("/api/v1/stock-levels/adjust", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                warehouse_id: warehouseId,
                product_variant_id: variantId,
                available_qty: qty,
              }),
            }).then(async (res) => {
              if (!res.ok) {
                const payload = await res.json().catch(() => null);
                throw new Error(payload?.error?.message ?? `Không ghi được tồn kho cho ${variant.sku}`);
              }
            });
          })
          .filter(Boolean) as Promise<void>[];

        if (newVariantTasks.length > 0) {
          try {
            await Promise.all(newVariantTasks);
            toast.success(`Đã ghi tồn kho ban đầu cho ${newVariantTasks.length} biến thể`);
          } catch (stockErr) {
            stockErrors.push(getErrorMessage(stockErr));
          }
        }

        // (2) Variant đã tồn tại — ghi khi user chỉnh số lượng tồn trong bảng.
        const existingStockErrors = await saveVariantStock(
          variantsToSave.filter((v) => Boolean(v.id)),
          warehouseId,
        );
        stockErrors.push(...existingStockErrors);
        if (existingStockErrors.length === 0) {
          const changedCount = variantsToSave.filter(
            (v) => v.id && v.stock_qty !== undefined && v.stock_qty !== v.stock_original,
          ).length;
          if (changedCount > 0) {
            toast.success(`Đã cập nhật tồn kho cho ${changedCount} biến thể`);
          }
        }

        if (stockErrors.length > 0) {
          toast.error(stockErrors[0]);
        }
      }

      // Dọn preview URLs
      for (const item of selectedFiles) {
        URL.revokeObjectURL(item.localUrl);
      }

      if (background) {
        productsQuery.refetch();
        toast.success(`Đã tạo "${savedProduct.name}" thành công`, { id: bgToastId });
      } else {
        setSelectedFiles([]);
        setOpen(false);
      }
    } catch (err) {
      if (background) {
        toast.error(`Lỗi tạo "${name}": ${getErrorMessage(err)}`, { id: bgToastId, duration: 10000 });
      } else {
        toast.error(getErrorMessage(err));
      }
    } finally {
      if (!background) setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Stats overview — tổng quan trước khi vào danh sách */}
      <ProductStatsCards
        total={productsQuery.data?.total ?? null}
        active={activeCountQuery.data?.total ?? null}
        draft={draftCountQuery.data?.total ?? null}
        archived={archivedCountQuery.data?.total ?? null}
        withoutVariants={activeProducts.filter((p) => (p.variants_count ?? 0) === 0).length}
        loading={productsQuery.isLoading}
      />

      <Card>
        <CardHeader className="flex flex-col gap-3 space-y-0 pb-3">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-xl font-bold">
                <Package className="h-5 w-5 text-primary" />
                Danh sách sản phẩm
              </CardTitle>
              <CardDescription>
                Quản lý theo nhóm: Laptop, Linh kiện PC, Phụ kiện & Gear và Khác.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <TooltipProvider delayDuration={200}>
                <div className="inline-flex rounded-md border bg-background p-0.5 shadow-sm">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant={viewMode === "grid" ? "default" : "outline"}
                        size="icon"
                        className="h-9 w-9 rounded-sm"
                        aria-label="Dạng lưới"
                        aria-pressed={viewMode === "grid"}
                        onClick={() => setViewMode("grid")}
                      >
                        <LayoutGrid className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Dạng lưới</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant={viewMode === "table" ? "default" : "outline"}
                        size="icon"
                        className="h-9 w-9 rounded-sm"
                        aria-label="Dạng bảng"
                        aria-pressed={viewMode === "table"}
                        onClick={() => setViewMode("table")}
                      >
                        <List className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Dạng bảng</TooltipContent>
                  </Tooltip>
                </div>
              </TooltipProvider>
              <Button onClick={startCreate} className="shadow-sm">
                <Plus className="mr-2 h-4 w-4" /> Thêm sản phẩm
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-3 pt-0">
          <Tabs
            value={activeTab || "laptop"}
            onValueChange={(v) => setFilters({ ...filters, group: v as ProductGroup, categoryId: "" })}
          >
            <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto p-1">
              <TabsTrigger value="laptop" className="px-3 py-1.5 text-xs sm:text-sm">Laptop</TabsTrigger>
              <TabsTrigger value="pc-parts" className="px-3 py-1.5 text-xs sm:text-sm">Linh kiện PC</TabsTrigger>
              <TabsTrigger value="gear" className="px-3 py-1.5 text-xs sm:text-sm">Phụ kiện & Gear</TabsTrigger>
              <TabsTrigger value="other" className="px-3 py-1.5 text-xs sm:text-sm">Khác</TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Filter bar */}
          <ProductFilters
            value={filters}
            onChange={setFilters}
            brandOptions={brandOptions}
            categoryOptions={filteredCategoryOptions}
            totalLabel={productsQuery.data?.total.toLocaleString("vi-VN")}
            filteredLabel={activeProducts.length > 0 ? activeProducts.length.toLocaleString("vi-VN") : undefined}
            isSearching={productsQuery.isFetching}
          />

          {/* Active filter chips */}
          <ProductFilterChips
            value={filters}
            brandName={filters.brandId ? brandMap.get(filters.brandId) : null}
            categoryName={filters.categoryId ? categoryMap.get(filters.categoryId) : null}
            categoryChildCount={categoryChildCount}
            onRemove={(key) => setFilters({ ...filters, [key]: key === "sort" ? "created_at:desc" : "" })}
            onClearAll={() => setFilters({ ...EMPTY_FILTER, group: (activeTab || "laptop") as ProductGroup })}
          />

          {viewMode === "grid" ? (
            <>
            {/* ===== Grid view (áp dụng cho cả desktop & mobile) ===== */}
            <div className="relative">
              {sortedProducts.length === 0 ? (
                productsQuery.isLoading || productsQuery.isFetching ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <ProductCardSkeleton key={i} />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border bg-card">
                    <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
                      <Package className="h-10 w-10 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">Chưa có sản phẩm nào</p>
                    </div>
                  </div>
                )
              ) : (
                <div
                  className={`grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 transition-opacity duration-200 ${
                    productsQuery.isFetching ? "pointer-events-none opacity-55" : "opacity-100"
                  }`}
                >
                  {sortedProducts.map((prod, index) => {
                    const brand = prod.brand_id ? brandMap.get(prod.brand_id) ?? null : null;
                    const category = prod.category_id ? categoryMap.get(prod.category_id) ?? null : null;
                    const cardData: ProductCardData = {
                      id: prod.id,
                      name: prod.name,
                      slug: prod.slug ?? null,
                      sku: prod.primary_sku || prod.slug || null,
                      brand_name: brand,
                      category_name: category,
                      price: prod.min_price ?? null,
                      compare_at_price: null,
                      image_url: prod.thumbnail_url ?? null,
                      stock_qty: prod.total_stock ?? 0,
                      is_active: prod.status === "active" ? true : prod.status === "archived" ? false : null,
                      status: prod.status,
                    };
                    return (
                      <div key={prod.id} className="relative">
                        <label className="absolute left-2 top-2 z-10 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded border bg-background/90 shadow-sm hover:bg-background">
                          <Checkbox
                            checked={selection.isSelected(prod.id)}
                            onCheckedChange={(checked) => {
                              if (checked !== selection.isSelected(prod.id)) {
                                selection.toggle(prod.id);
                              }
                            }}
                            aria-label={`Chọn ${prod.name}`}
                            className="h-4 w-4"
                          />
                        </label>
                        <ProductCard
                          product={cardData}
                          index={(page - 1) * 20 + index + 1}
                          onEdit={() => void startEdit(prod)}
                          onDelete={() => setConfirmingDeleteId(prod.id)}
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Bulk toolbar cho grid view (chỉ hiện khi có chọn) */}
              <div className="mt-4">
                <BulkActionsToolbar
                  count={selection.count}
                  entityLabel="sản phẩm"
                  onClear={selection.clear}
                  onRequestDelete={() => {
                    if (window.confirm(`Xoá ${selection.count} sản phẩm đã chọn? Hành động không thể hoàn tác và có thể fail nếu còn biến thể/đơn hàng liên quan.`)) {
                      void handleBulkDeleteProducts();
                    }
                  }}
                  isPending={bulkDeleteProducts.isPending}
                />
              </div>

              {/* Dialog xác nhận xoá dùng chung cho grid view (mỗi card chỉ gọi setConfirmingDeleteId). */}
              <ConfirmDeleteDialog
                entity="products"
                id={confirmingDeleteId ?? ""}
                open={confirmingDeleteId !== null}
                onOpenChange={(o) => {
                  if (!o) setConfirmingDeleteId(null);
                }}
              />
            </div>
            </>
          ) : (
            <>
          {/* ===== Desktop: bảng đầy đủ (ẩn trên mobile) ===== */}
          <div className="hidden md:block overflow-x-auto rounded-md border">
          <BulkActionsToolbar
            count={selection.count}
            entityLabel="sản phẩm"
            onClear={selection.clear}
            onRequestDelete={() => {
              if (window.confirm(`Xoá ${selection.count} sản phẩm đã chọn? Hành động không thể hoàn tác và có thể fail nếu còn biến thể/đơn hàng liên quan.`)) {
                void handleBulkDeleteProducts();
              }
            }}
            isPending={bulkDeleteProducts.isPending}
          />
            <Table className="w-full">
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="w-9">
                    <Checkbox
                      checked={allOnPageSelected}
                      onCheckedChange={() => selection.toggleAll(pageIds)}
                      aria-label="Chọn tất cả"
                      ref={(el) => {
                        if (el && "indeterminate" in el) {
                          (el as HTMLInputElement).indeterminate = !allOnPageSelected && someOnPageSelected;
                        }
                      }}
                    />
                  </TableHead>
                  <TableHead className="hidden lg:table-cell w-11">STT</TableHead>
                  <TableHead className="min-w-0">Sản phẩm</TableHead>
                  <TableHead className="hidden 2xl:table-cell w-[130px]">Mã/SKU</TableHead>
                  <TableHead className="hidden xl:table-cell w-[115px]">Thương hiệu</TableHead>
                  <TableHead className="hidden xl:table-cell w-[130px]">Danh mục</TableHead>
                  <TableHead className="w-[110px] text-right">Giá bán</TableHead>
                  <TableHead className="hidden 2xl:table-cell w-[76px] text-center">Biến thể</TableHead>
                  <TableHead className="w-[130px]">Trạng thái</TableHead>
                  <TableHead className="w-[92px] text-right">Hành động</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody
                className={
                  productsQuery.isFetching && sortedProducts.length > 0
                    ? "pointer-events-none opacity-55 transition-opacity duration-200"
                    : "transition-opacity duration-200"
                }
              >
                {sortedProducts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} className="text-center text-muted-foreground py-12">
                      {productsQuery.isLoading || productsQuery.isFetching ? (
                        <div className="flex items-center justify-center gap-2 text-sm">
                          <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
                          <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
                          <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground" />
                          <span className="ml-2">Đang tải sản phẩm...</span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-2 py-4">
                          <Package className="h-8 w-8 text-muted-foreground/50" />
                          <p className="text-sm">Không tìm thấy sản phẩm nào phù hợp bộ lọc</p>
                          {(filters.status || filters.brandId || filters.categoryId || filters.search) && (
                            <Button variant="outline" size="sm" onClick={() => setFilters(EMPTY_FILTER)}>
                              <X className="mr-1 h-3.5 w-3.5" /> Xoá bộ lọc
                            </Button>
                          )}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ) : (
                  sortedProducts.map((prod, index) => {
                    const b = prod.brand_id ? brandMap.get(prod.brand_id) : null;
                    const c = prod.category_id ? categoryMap.get(prod.category_id) : null;
                    const variantsCount = prod.variants_count ?? 0;
                    const totalStock = prod.total_stock ?? 0;
                    const isOutOfStock = totalStock <= 0;
                    const minPrice = prod.min_price ?? null;
                    const checked = selection.isSelected(prod.id);
                    return (
                      <TableRow
                        key={prod.id}
                        data-state={checked ? "selected" : undefined}
                        className={cn(
                          "group",
                          isOutOfStock && "bg-rose-50/70 hover:bg-rose-100/70 dark:bg-rose-950/20",
                        )}
                      >
                        <TableCell>
                          <Checkbox
                            checked={checked}
                            onCheckedChange={() => selection.toggle(prod.id)}
                            aria-label={`Chọn ${prod.name}`}
                          />
                        </TableCell>
                        <TableCell className="hidden lg:table-cell text-muted-foreground tabular-nums">{(page - 1) * 20 + index + 1}</TableCell>
                        <TableCell className="max-w-0">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {prod.thumbnail_url ? (
                              <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md border bg-muted">
                                <Image src={prod.thumbnail_url} alt="" width={40} height={40} className="h-full w-full object-cover" />
                              </div>
                            ) : (
                              <div className="h-10 w-10 shrink-0 rounded-md border bg-muted flex items-center justify-center text-[10px] text-muted-foreground">N/A</div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold leading-tight truncate">{prod.name}</div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                                {prod.short_description ? (
                                  <span className="truncate">{prod.short_description}</span>
                                ) : null}
                                {/* Khi màn hình hẹp (< xl), hiện gọn thương hiệu & danh mục ngay dưới tên SP */}
                                {(b || c) && (
                                  <span className="xl:hidden truncate text-[11px] text-muted-foreground/80">
                                    {[b, c].filter(Boolean).join(" · ")}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden 2xl:table-cell font-mono text-xs text-muted-foreground max-w-[130px] truncate">
                          {prod.primary_sku || prod.slug || "-"}
                        </TableCell>
                        <TableCell className="hidden xl:table-cell max-w-[115px] truncate">
                          {b ?? <span className="text-xs italic text-muted-foreground/60">—</span>}
                        </TableCell>
                        <TableCell className="hidden xl:table-cell max-w-[130px] truncate">
                          {c ?? <span className="text-xs italic text-muted-foreground/60">—</span>}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          {minPrice != null ? (
                            <div className="font-semibold tabular-nums text-foreground">{formatCurrency(minPrice)}</div>
                          ) : (
                            <span className="text-xs italic text-muted-foreground/60">Liên hệ</span>
                          )}
                        </TableCell>
                        <TableCell className="hidden 2xl:table-cell text-center">
                          {variantsCount > 0 ? (
                            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-primary/10 px-1.5 text-xs font-semibold text-primary tabular-nums">
                              {variantsCount}
                            </span>
                          ) : (
                            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-rose-50 px-1.5 text-xs font-medium text-rose-600 ring-1 ring-rose-200">
                              0
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={cn(
                              "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold",
                              prod.status === "active" && "bg-emerald-100 text-emerald-700",
                              prod.status === "archived" && "bg-zinc-100 text-zinc-600",
                              (prod.status === "draft" || !prod.status) && "bg-amber-100 text-amber-700",
                            )}>
                              <span className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                prod.status === "active" && "bg-emerald-500",
                                prod.status === "archived" && "bg-zinc-400",
                                (prod.status === "draft" || !prod.status) && "bg-amber-500",
                              )} />
                              {prod.status === "active" ? "Đang bán" : prod.status === "archived" ? "Ngừng bán" : "Nháp"}
                            </span>
                            {isOutOfStock ? (
                              <span className="inline-flex items-center whitespace-nowrap rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white shadow-sm">
                                Hết hàng (0)
                              </span>
                            ) : (
                              <span className="inline-flex items-center whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200">
                                Tồn: {totalStock}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1.5">
                            <TooltipProvider delayDuration={300}>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button size="sm" variant="outline" onClick={() => startEdit(prod)} className="h-8 px-2.5">
                                    <Edit className="h-3.5 w-3.5" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Sửa sản phẩm</TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                            <ConfirmDeleteDialog
                              entity="products"
                              id={prod.id}
                              trigger={
                                <Button size="sm" variant="outline" className="h-8 px-2.5 text-rose-600 hover:bg-rose-50 hover:text-rose-700">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              }
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* ===== Mobile: danh sách card (ẩn trên desktop) ===== */}
          <div className="md:hidden space-y-3">
            {sortedProducts.length === 0 ? (
              <div className="text-center text-muted-foreground py-8 text-sm">
                {productsQuery.isLoading ? "Đang tải dữ liệu..." : "Không tìm thấy sản phẩm nào"}
              </div>
            ) : (
              sortedProducts.map((prod, index) => {
                const b = prod.brand_id ? brandMap.get(prod.brand_id) : null;
                const c = prod.category_id ? categoryMap.get(prod.category_id) : null;
                const variantsCount = prod.variants_count ?? 0;
                return (
                  <div key={prod.id} className="rounded-lg border bg-card p-3">
                    <div className="flex gap-3">
                      {prod.thumbnail_url ? (
                        <Image src={prod.thumbnail_url} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded object-cover border" />
                      ) : (
                        <div className="h-14 w-14 shrink-0 bg-muted rounded flex items-center justify-center border text-[10px] text-muted-foreground">Ảnh</div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold leading-tight line-clamp-2">
                              <span className="text-muted-foreground">{index + 1}. </span>
                              {prod.name}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] text-muted-foreground truncate">{prod.slug ?? "-"}</div>
                          </div>
                          <span className={`shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-semibold ${prod.status === "active" ? "bg-green-100 text-green-800" :
                              prod.status === "archived" ? "bg-gray-100 text-gray-800" : "bg-yellow-100 text-yellow-800"
                            }`}>
                            {prod.status === "active" ? "Đang bán" : prod.status === "archived" ? "Ngừng bán" : "Nháp"}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                          <span>{b ?? "Chưa có thương hiệu"}</span>
                          <span>·</span>
                          <span>{c ?? "Chưa phân loại"}</span>
                          <span>·</span>
                          <span>{variantsCount} biến thể</span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Button size="sm" variant="outline" className="flex-1" onClick={() => startEdit(prod)}>
                        <Edit className="h-4 w-4 mr-1" /> Sửa
                      </Button>
                      <ConfirmDeleteDialog
                        entity="products"
                        id={prod.id}
                        trigger={
                          <Button size="sm" variant="destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        }
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
          </>
          )}
        </CardContent>
        {productsQuery.data && productsQuery.data.totalPages > 1 && (
          <CardContent className="pt-3">
            <PaginationBar
              page={page}
              totalPages={productsQuery.data.totalPages}
              total={productsQuery.data.total}
              pageSize={productsQuery.data.pageSize}
              isFetching={productsQuery.isFetching}
              onChange={setPage}
            />
          </CardContent>
        )}
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="flex flex-col gap-0 mx-0 w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] sm:w-full sm:max-w-5xl max-h-[92vh] sm:max-h-[90vh] overflow-hidden p-0"
        >
          <DialogHeader className="shrink-0 border-b px-4 py-3 sm:px-6 sm:py-4">
            <DialogTitle>{editingProduct ? "Chỉnh sửa sản phẩm" : "Thêm mới sản phẩm toàn diện"}</DialogTitle>
            <DialogDescription className="hidden sm:block">
              Form tích hợp cho phép điền thông tin chung, chọn danh mục/thương hiệu và thêm biến thể cùng lúc.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
            {/* AI paste box — tạm ẩn theo yêu cầu admin (bật lại: đổi false → true). */}
            {false && !editingProduct && <AIPasteBox onApply={applyAISuggestions} />}

            {/* ============================================================
                THÔNG TIN CƠ BẢN — luôn hiện. Đủ để tạo 1 sản phẩm đơn giản.
               ============================================================ */}
            <div className="space-y-4 rounded-lg border bg-card px-3 py-3 sm:px-4 sm:py-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Tên sản phẩm <span className="text-destructive">*</span></Label>
                  <Input
                    value={name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setName(nextName);
                      if (slugTouched) return;
                      const base = slugify(nextName);
                      if (!base) {
                        setSlug("");
                        return;
                      }
                      const existed = activeProducts.some((p) => p.slug === base && p.id !== editingProduct?.id);
                      setSlug(existed ? withDateSuffix(base) : base);
                    }}
                    placeholder="VD: Balo Targus 15.6 inch"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Slug</Label>
                  <Input
                    value={slug}
                    onChange={(e) => {
                      setSlug(e.target.value);
                      setSlugTouched(true);
                    }}
                    placeholder="balo-targus-15-6-inch"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Danh mục</Label>
                  <OptionsSelect
                    options={categoryOptions}
                    value={categoryId}
                    onValueChange={(v) => {
                      setCategoryId(v);
                      setTimeout(() => {
                        const inherited = findTemplateForCategory(v, specTemplates, categories);
                        if (inherited && !specTemplateId) setSpecTemplateId(inherited.id);
                      }, 0);
                    }}
                    placeholder="Chọn danh mục..."
                  />
                  {categoryId && (
                    <p className="text-xs text-muted-foreground">
                      {getAncestors(categoryId, categories)
                        .map((c) => c.name)
                        .reverse()
                        .join(" / ")}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Thương hiệu</Label>
                  <OptionsSelect
                    options={brandOptions}
                    value={brandId}
                    onValueChange={setBrandId}
                    placeholder="Chọn (tuỳ chọn)..."
                    searchable
                    searchPlaceholder="Tìm thương hiệu..."
                  />
                </div>
                <div className="space-y-2">
                  <Label>Trạng thái</Label>
                  <Select value={status} onValueChange={setStatus}>
                    <SelectTrigger>
                      <SelectValue placeholder="Chọn trạng thái..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Bản nháp (Draft)</SelectItem>
                      <SelectItem value="active">Kích hoạt (Active)</SelectItem>
                      <SelectItem value="archived">Lưu trữ (Archived)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Ảnh đại diện — gọn hơn ở section cơ bản */}
              <div
                className={`space-y-2 transition-all ${imageDragging ? "opacity-80" : ""}`}
                onDragOver={onImageDragOver}
                onDragEnter={onImageDragEnter}
                onDragLeave={onImageDragLeave}
                onDrop={onImageDrop}
              >
                <div className="flex items-center justify-between">
                  <Label>Hình ảnh sản phẩm</Label>
                  <Label
                    htmlFor="product-thumb-upload"
                    className="inline-flex h-8 cursor-pointer items-center justify-center rounded-md bg-secondary hover:bg-secondary/80 px-3 text-xs font-medium border transition-colors"
                  >
                    {uploading ? "Đang tải..." : "Tải ảnh"}
                  </Label>
                  <Input
                    id="product-thumb-upload"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </div>
                {imagePreviews.length === 0 ? (
                  <div
                    className={`border-2 border-dashed rounded-lg p-6 text-center text-xs transition-colors cursor-pointer ${imageDragging
                        ? "border-primary bg-primary/5 text-primary font-medium"
                        : "border-muted-foreground/40 bg-muted/20 text-muted-foreground"
                      }`}
                    onClick={() => document.getElementById("product-thumb-upload")?.click()}
                  >
                    {imageDragging ? (
                      <>Thả ảnh vào đây...</>
                    ) : (
                      <>Chưa có hình ảnh. Kéo thả ảnh vào đây hoặc nhấn "Tải ảnh" — click ảnh để chọn làm đại diện.</>
                    )}
                  </div>
                ) : (
                  <div className="relative">
                    {imageDragging && (
                      <div className="absolute inset-0 z-10 flex items-center justify-center rounded-md border-2 border-primary bg-primary/10 backdrop-blur-sm">
                        <span className="text-primary font-semibold text-sm">Thả ảnh để thêm...</span>
                      </div>
                    )}
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 sm:gap-3">
                      {imagePreviews.map((imgUrl) => {
                      const isCover = imgUrl === coverUrl;
                      return (
                        <div
                          key={imgUrl}
                          className={`group relative rounded-md overflow-hidden border bg-card aspect-square cursor-pointer transition-all ${isCover ? "ring-2 ring-primary border-primary shadow-sm" : "hover:border-muted-foreground"
                            }`}
                          onClick={() => setAsThumbnail(imgUrl)}
                        >
                          <Image src={imgUrl} alt="" fill sizes="20vw" className="object-cover" />
                          {isCover && (
                            <div className="absolute top-1 left-1 bg-primary text-primary-foreground text-[9px] px-1.5 py-0.5 rounded font-semibold shadow">
                              Đại diện
                            </div>
                          )}
                          <Button
                            size="icon"
                            variant="destructive"
                            className="absolute top-1 right-1 h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity shadow"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeUploadedImage(imgUrl);
                            }}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              </div>

              {/* Giá bán nhanh + Tồn kho + Cửa hàng + Kho — chỉ hiện khi tạo mới và chưa có variant chi tiết */}
              {!editingProduct && variants.length === 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="space-y-2">
                    <Label className="whitespace-nowrap">Giá bán</Label>
                    <div className="relative">
                      <Input
                        type="number"
                        min={0}
                        value={quickPrice}
                        onChange={(e) => {
                          const v = e.target.value;
                          setQuickPrice(v === "" ? "" : Number(v));
                        }}
                        placeholder="VD: 350000"
                        className="pr-12"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">đ</span>
                    </div>
                    {quickPrice !== "" && Number(quickPrice) > 0 ? (
                      <p className="text-xs text-muted-foreground">
                        = {Number(quickPrice).toLocaleString("vi-VN")} đ
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Để trống → hiển thị <strong className="text-foreground">&quot;Giá liên hệ&quot;</strong>
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label className="whitespace-nowrap">Tồn kho ban đầu</Label>
                    <Input
                      type="number"
                      min={0}
                      value={quickStock}
                      onChange={(e) => {
                        const v = e.target.value;
                        setQuickStock(v === "" ? "" : Number(v));
                      }}
                      placeholder="VD: 10"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="whitespace-nowrap">Cửa hàng</Label>
                    <OptionsSelect
                      options={shopOptions}
                      value={shopId}
                      onValueChange={(v) => {
                        setShopId(v);
                        setWarehouseId(""); // reset để effect chọn lại kho đầu của cửa hàng mới
                      }}
                      placeholder="Chọn cửa hàng..."
                      disabled={myShops.length === 0}
                    />
                    {myShopsQuery.isLoading ? (
                      <p className="text-xs text-muted-foreground">Đang tải cửa hàng...</p>
                    ) : myShops.length === 0 ? (
                      <p className="text-xs text-amber-600">Tài khoản chưa được gán cửa hàng nào.</p>
                    ) : null}
                  </div>

                  <div className="space-y-2">
                    <Label className="whitespace-nowrap">Kho hàng</Label>
                    <OptionsSelect
                      options={warehouseOptions}
                      value={warehouseId}
                      onValueChange={setWarehouseId}
                      placeholder="Chọn kho..."
                      disabled={warehouses.length === 0}
                    />
                    {warehouses.length === 0 && (
                      <p className="text-xs text-amber-600">
                        {shopId ? "Cửa hàng này chưa có kho." : "Chưa có kho — tạo ở mục Kho hàng trước."}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* ============================================================
                MÔ TẢ & TỪ KHÓA — collapsible
               ============================================================ */}
            <Section
              key={`desc-${dialogOpenNonce}-${editingProduct?.id ?? "new"}`}
              title="Mô tả & Từ khóa"
              description="Mô tả ngắn, mô tả chi tiết, tags"
              icon={<FileText className="h-4 w-4 text-muted-foreground" />}
              badge={[shortDesc, description, tagsInput].filter(Boolean).length || null}
              defaultOpen
            >
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Mô tả ngắn</Label>
                  <Input value={shortDesc} onChange={(e) => setShortDesc(e.target.value)} placeholder="Một dòng giới thiệu sản phẩm..." />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Mô tả chi tiết <span className="text-xs text-muted-foreground font-normal">(hỗ trợ HTML)</span></Label>
                    <div className="inline-flex rounded-md border bg-muted/40 p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setDescriptionTab("preview")}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded ${descriptionTab === "preview" ? "bg-background shadow-sm font-semibold" : "text-muted-foreground"}`}
                      >
                        <Eye className="h-3.5 w-3.5" /> Xem trước
                      </button>
                      <button
                        type="button"
                        onClick={() => setDescriptionTab("edit")}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded ${descriptionTab === "edit" ? "bg-background shadow-sm font-semibold" : "text-muted-foreground"}`}
                      >
                        <Pencil className="h-3.5 w-3.5" /> Chỉnh sửa
                      </button>
                    </div>
                  </div>
                  {descriptionTab === "edit" ? (
                    <>
                      <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder='Có thể paste HTML từ AI hoặc viết tay. VD: <h3>Cấu hình</h3><ul><li>CPU: i7-1255U</li></ul>'
                        className="flex min-h-[160px] sm:min-h-[260px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm font-mono shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      />
                      {/* Live mini preview để soạn mà biết layout hiện ra sao */}
                      {description.trim() ? (
                        <details className="rounded-md border bg-muted/20 px-3 py-2 text-xs">
                          <summary className="cursor-pointer select-none text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5">
                            <Eye className="h-3.5 w-3.5" /> Preview trực tiếp (đang hiển thị)
                          </summary>
                          <div
                            className="product-description-preview mt-2 prose prose-sm max-w-none text-foreground"
                            dangerouslySetInnerHTML={{ __html: description }}
                          />
                        </details>
                      ) : null}
                    </>
                  ) : description ? (
                    <>
                      <div
                        className="product-description-preview min-h-[160px] sm:min-h-[260px] rounded-md border bg-card px-4 py-3 text-sm"
                        dangerouslySetInnerHTML={{ __html: description }}
                      />
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-muted-foreground">
                          Đây là giao diện hiển thị thật trên trang khách hàng.
                        </p>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(description ?? "");
                                toast.success("Đã sao chép HTML vào clipboard");
                              } catch {
                                toast.error("Không thể sao chép — trình duyệt chặn clipboard");
                              }
                            }}
                          >
                            <ClipboardCopy className="mr-1 h-3 w-3" /> Sao chép HTML
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            onClick={() => setDescriptionTab("edit")}
                          >
                            <Pencil className="mr-1 h-3 w-3" /> Sửa mô tả
                          </Button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="min-h-[160px] sm:min-h-[260px] rounded-md border border-dashed bg-muted/20 px-4 py-3 text-xs text-muted-foreground flex flex-col items-center justify-center gap-2 text-center">
                      <span>Chưa có nội dung mô tả. Nếu để trống, hệ thống sẽ tự tạo mô tả cơ bản từ thông số máy khi lưu.</span>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="h-7 px-2.5 text-xs"
                          onClick={() => {
                            if (!name.trim()) {
                              toast.error("Vui lòng nhập tên sản phẩm trước");
                              return;
                            }
                            const autoInput = {
                              name,
                              brandName: brandId ? brandMap.get(brandId) : null,
                              categoryName: categoryId ? categoryMap.get(categoryId) : null,
                              specs: specValues,
                              templateFields,
                              giftNames: selectedGifts.map((g) => g.name),
                            };
                            if (!shortDesc.trim()) {
                              setShortDesc(buildAutoShortDescription(autoInput));
                            }
                            setDescription(buildAutoDescriptionHtml(autoInput));
                          }}
                        >
                          <Sparkles className="mr-1 h-3 w-3" /> Tạo từ thông số
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          onClick={() => setDescriptionTab("edit")}
                        >
                          <Pencil className="mr-1 h-3 w-3" /> Bắt đầu soạn mô tả
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Thẻ (Tags)</Label>
                  <Input value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} placeholder="laptop, dell, xps" />
                  <div className="flex flex-wrap gap-2">
                    {TAG_SUGGESTIONS.map((tag) => (
                      <Button
                        key={tag}
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const current = tagsInput
                            .split(",")
                            .map((t) => t.trim())
                            .filter(Boolean);
                          if (!current.includes(tag)) {
                            setTagsInput([...current, tag].join(", "));
                          }
                        }}
                      >
                        {tag}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            </Section>

            {/* ============================================================
                THÔNG SỐ KỸ THUẬT — collapsible, ẩn cho sản phẩm đơn giản
               ============================================================ */}
            <Section
              key={`specs-${dialogOpenNonce}-${editingProduct?.id ?? "new"}`}
              title="Thông số kỹ thuật"
              description="Chỉ cần điền cho laptop / linh kiện. Sản phẩm đơn giản có thể bỏ qua."
              icon={<Cpu className="h-4 w-4 text-muted-foreground" />}
              badge={Object.values(specValues).filter(Boolean).length || null}
              defaultOpen
            >
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Mẫu thông số (Spec template)</Label>
                  <OptionsSelect
                    options={specTemplateOptions}
                    value={specTemplateId}
                    onValueChange={setSpecTemplateId}
                    placeholder="Chọn mẫu specs..."
                  />
                  {inheritedTemplate && !specTemplateId && (
                    <p className="text-xs text-muted-foreground">
                      Gợi ý kế thừa từ
                      {inheritedFromName ? <> danh mục cha <strong className="text-foreground">{inheritedFromName}</strong>:</> : ":"}{" "}
                      <button
                        type="button"
                        className="underline underline-offset-2 text-foreground hover:opacity-80"
                        onClick={() => setSpecTemplateId(inheritedTemplate.id)}
                      >
                        Áp dụng {inheritedTemplate.name}
                      </button>
                    </p>
                  )}
                  {inheritedTemplate && specTemplateId === inheritedTemplate.id && inheritedFromName && (
                    <p className="text-xs text-muted-foreground">
                      Đang dùng template kế thừa từ <strong className="text-foreground">{inheritedFromName}</strong>.
                    </p>
                  )}
                </div>

                {templateFields.length === 0 ? (
                  <div className="text-xs text-muted-foreground border rounded-md p-3">
                    Chọn Spec template ở trên để hiện các trường thông số (RAM, VGA, trọng lượng, cổng kết nối...).
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {templateFields.map((field) => (
                      <div key={field.key} className="space-y-1">
                        <Label className="text-xs">{field.label ?? field.key}</Label>
                        <SpecAutocompleteInput
                          value={specValues[field.key] ?? ""}
                          onChange={(val) => setSpecValues((prev) => ({ ...prev, [field.key]: val }))}
                          suggestions={getSpecSuggestionsForField(
                            field.key,
                            field.label,
                            dynamicSpecsByKey[field.key] ?? [],
                          )}
                          placeholder={`Nhập ${field.label ?? field.key}`}
                        />
                      </div>
                    ))}
                  </div>
                )}
                {/* Bảo hành — ô nhập số tháng / ngày hết hạn cụ thể.
                    Dữ liệu lưu dưới dạng spec key "warranty_months" (số) và
                    "warranty_end_date" (YYYY-MM-DD) để POS checkout tự tạo BH. */}
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t">
                  <div className="space-y-1">
                    <Label className="text-xs flex items-center gap-1">
                      <ShieldCheck className="h-3 w-3 text-emerald-600" />
                      Bảo hành (tháng)
                    </Label>
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={specValues["warranty_months"] ?? ""}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/\D/g, "");
                        setSpecValues((prev) => ({
                          ...prev,
                          warranty_months: raw,
                          warranty: raw ? `${raw} tháng` : (prev.warranty ?? ""),
                        }));
                      }}
                      placeholder="VD: 12"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs flex items-center gap-1">
                      <Calendar className="h-3 w-3 text-muted-foreground" />
                      Ngày hết hạn cụ thể
                    </Label>
                    <Input
                      type="date"
                      value={(specValues["warranty_end_date"] as string) ?? ""}
                      onChange={(e) =>
                        setSpecValues((prev) => ({ ...prev, warranty_end_date: e.target.value }))
                      }
                    />
                    <p className="text-[10px] text-muted-foreground">
                      Nếu nhập ngày này, POS sẽ ưu tiên dùng thay vì tính từ số tháng.
                    </p>
                  </div>
                </div>
              </div>
            </Section>

            {/* ============================================================
                QUÀ TẶNG KÈM — collapsible
               ============================================================ */}
            <Section
              key={`gifts-${dialogOpenNonce}-${editingProduct?.id ?? "new"}`}
              title="Quà tặng kèm"
              description="Chọn 1 combo sẵn, nhập thêm quà khác, hoặc tìm chọn nhiều sản phẩm"
              icon={<Gift className="h-4 w-4 text-muted-foreground" />}
              badge={selectedGifts.length || null}
              defaultOpen
            >
              <GiftProductPicker
                excludeProductId={editingProduct?.id}
                value={selectedGifts}
                onChange={setSelectedGifts}
              />
            </Section>

            {/* ============================================================
                BIẾN THỂ NHIỀU CẤU HÌNH — collapsible, override quick price
               ============================================================ */}
            <Section
              key={`variants-${dialogOpenNonce}-${editingProduct?.id ?? "new"}`}
              title="Biến thể nhiều cấu hình"
              description="Cần khi sản phẩm có nhiều phiên bản (i5/i7, 16GB/32GB...). Bỏ qua nếu sản phẩm đơn giản."
              icon={<Layers3 className="h-4 w-4 text-muted-foreground" />}
              badge={variants.length || null}
              defaultOpen
            >
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Cửa hàng</Label>
                    <OptionsSelect
                      options={shopOptions}
                      value={shopId}
                      onValueChange={(v) => {
                        setShopId(v);
                        setWarehouseId("");
                      }}
                      placeholder="Chọn cửa hàng..."
                      disabled={myShops.length === 0}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">
                      {editingProduct
                        ? "Kho hàng (nơi áp dụng tồn kho)"
                        : "Kho hàng (nhập tồn ban đầu cho biến thể)"}
                    </Label>
                    <OptionsSelect
                      options={warehouseOptions}
                      value={warehouseId}
                      onValueChange={setWarehouseId}
                      placeholder="Chọn kho..."
                      disabled={warehouses.length === 0}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-end bg-muted/40 p-3 rounded-lg border">
                  <div className="space-y-1">
                    <Label className="text-xs">SKU</Label>
                    <Input size={1} value={newSku} onChange={(e) => setNewSku(e.target.value)} placeholder="DELL-XPS13-I7" className="h-8" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Tên cấu hình</Label>
                    <Input size={1} value={newVarName} onChange={(e) => setNewVarName(e.target.value)} placeholder="i5-12500H/16GB/512GB/RTX3050" className="h-8" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Giá bán</Label>
                    <Input type="number" value={newSellingPrice} onChange={(e) => setNewSellingPrice(Number(e.target.value))} className="h-8" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Giá vốn</Label>
                    <Input type="number" value={newCostPrice} onChange={(e) => setNewCostPrice(Number(e.target.value))} className="h-8" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Tồn ban đầu</Label>
                    <Input type="number" min={0} value={newInitialStock} onChange={(e) => setNewInitialStock(Number(e.target.value))} className="h-8" />
                  </div>
                  <Button size="sm" type="button" onClick={addVariantToForm} className="h-8 col-span-2 sm:col-span-5 w-full sm:w-auto sm:justify-self-start">
                    <Plus className="h-4 w-4 mr-1" /> Thêm biến thể
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Tên cấu hình tự rút từ tên SP thành dạng CPU/RAM/SSD/VGA (vd: i5-12500H/16GB/512GB/RTX3050).
                  SKU / giá / tồn lấy từ phần trên. Ô bạn tự gõ sẽ không bị đè.
                </p>

                {variants.length > 0 && quickPrice !== "" && !editingProduct && (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    ⚠️ Đã có biến thể chi tiết — &quot;Giá bán nhanh&quot; ở trên sẽ bị bỏ qua.
                  </p>
                )}

                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="min-w-[150px]">SKU</TableHead>
                        <TableHead className="min-w-[160px]">Tên cấu hình</TableHead>
                        <TableHead className="min-w-[120px]">Giá bán</TableHead>
                        <TableHead className="min-w-[120px]">Giá vốn</TableHead>
                        <TableHead className="min-w-[110px]">
                          {editingProduct ? "Tồn kho" : "Tồn ban đầu"}
                        </TableHead>
                        <TableHead className="text-right">Xoá</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {variants.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center text-muted-foreground py-4 text-xs">
                            Chưa có cấu hình biến thể nào được thêm
                          </TableCell>
                        </TableRow>
                      ) : (
                        variants.map((v, i) => (
                          <TableRow key={v.id ?? `new-${v.sku}-${i}`}>
                            <TableCell>
                              <Input
                                value={v.sku}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setVariants((prev) => prev.map((row, idx) => (idx === i ? { ...row, sku: val } : row)));
                                }}
                                className="h-8 font-mono text-xs"
                                aria-label={`SKU biến thể ${i + 1}`}
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                value={v.name}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setVariants((prev) => prev.map((row, idx) => (idx === i ? { ...row, name: val } : row)));
                                }}
                                className="h-8 text-sm"
                                aria-label={`Tên biến thể ${i + 1}`}
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                min={0}
                                value={v.selling_price}
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 0;
                                  setVariants((prev) => prev.map((row, idx) => (idx === i ? { ...row, selling_price: val } : row)));
                                }}
                                className="h-8 text-sm font-semibold"
                                aria-label={`Giá bán biến thể ${i + 1}`}
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                min={0}
                                value={v.cost_price}
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 0;
                                  setVariants((prev) => prev.map((row, idx) => (idx === i ? { ...row, cost_price: val } : row)));
                                }}
                                className="h-8 text-sm"
                                aria-label={`Giá vốn biến thể ${i + 1}`}
                              />
                            </TableCell>
                            <TableCell>
                              {/* Biến thể ĐÃ tồn tại → sửa tồn hiện tại của kho đang chọn.
                                  Biến thể MỚI (chưa có id) → nhập tồn ban đầu sẽ tạo. */}
                              {v.id ? (
                                <Input
                                  type="number"
                                  min={0}
                                  disabled={stockLoading}
                                  value={v.stock_qty ?? 0}
                                  onChange={(e) => {
                                    const qty = Number(e.target.value) || 0;
                                    setVariants((prev) => prev.map((row, idx) => (idx === i ? { ...row, stock_qty: qty } : row)));
                                  }}
                                  className="h-8 w-24"
                                  aria-label={`Tồn kho biến thể ${i + 1}`}
                                />
                              ) : (
                                <Input
                                  type="number"
                                  min={0}
                                  value={v.initial_stock ?? 0}
                                  onChange={(e) => {
                                    const qty = Number(e.target.value) || 0;
                                    setVariants((prev) => prev.map((row, idx) => (idx === i ? { ...row, initial_stock: qty } : row)));
                                  }}
                                  className="h-8 w-24"
                                  aria-label={`Tồn ban đầu biến thể ${i + 1}`}
                                />
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => removeVariantFromForm(i, v.id)}>
                                <X className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </Section>
          </div>

          <DialogFooter className="shrink-0 gap-2 sm:gap-2 border-t bg-background px-4 py-3 sm:px-6 sm:py-4">
            <Button variant="outline" onClick={() => setOpen(false)} className="w-full sm:w-auto">Huỷ</Button>
            {!editingProduct && (
              <Button
                variant="secondary"
                onClick={() => void handleSave(true)}
                disabled={uploading}
                className="w-full sm:w-auto"
              >
                <Plus className="mr-2 h-4 w-4" /> Lưu &amp; thêm tiếp
              </Button>
            )}
            <Button onClick={() => void handleSave(false)} disabled={updateProduct.isPending || uploading} className="w-full sm:w-auto">
              <Save className="mr-2 h-4 w-4" /> {editingProduct ? "Lưu thay đổi" : "Tạo sản phẩm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
