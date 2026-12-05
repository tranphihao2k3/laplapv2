/**
 * Danh mục chuẩn các bệnh / dịch vụ sửa chữa laptop.
 * Dùng cho phiếu bảo hành sửa chữa để:
 *  - Nhân viên click chọn nhanh, chỉ cần điền giá + SĐT + số tháng BH.
 *  - Chuẩn hoá tên nhóm & dịch vụ trong dữ liệu (phục vụ báo cáo thống kê sau này).
 */

export type RepairGroupId = "software" | "power" | "parts" | "other";

export type RepairPreset = {
  id: string;
  group: RepairGroupId;
  label: string;
  /** Số tháng BH linh kiện / hỗ trợ gợi ý khi chọn dịch vụ này */
  defaultMonths: number;
};

export const REPAIR_GROUPS: Array<{ id: RepairGroupId; label: string }> = [
  { id: "software", label: "Phần mềm" },
  { id: "power", label: "Nguồn & Main" },
  { id: "parts", label: "Thay linh kiện" },
  { id: "other", label: "Bệnh khác" },
];

export const REPAIR_PRESETS: RepairPreset[] = [
  // 1. Phần mềm
  { id: "install-win", group: "software", label: "Cài Windows", defaultMonths: 1 },
  { id: "install-office", group: "software", label: "Cài Office", defaultMonths: 1 },
  { id: "install-win-office", group: "software", label: "Cài Windows + Office", defaultMonths: 1 },
  { id: "install-apps", group: "software", label: "Cài phần mềm chuyên ngành", defaultMonths: 1 },
  { id: "optimize-virus", group: "software", label: "Diệt virus / Tối ưu máy", defaultMonths: 1 },

  // 2. Sửa nguồn & Mainboard
  { id: "repair-power", group: "power", label: "Sửa nguồn", defaultMonths: 3 },
  { id: "repair-main", group: "power", label: "Sửa mainboard", defaultMonths: 3 },
  { id: "repair-charge-ic", group: "power", label: "Sửa IC sạc / Không nhận sạc", defaultMonths: 3 },
  { id: "repair-no-display", group: "power", label: "Máy không lên hình", defaultMonths: 3 },
  { id: "repair-water", group: "power", label: "Cứu máy vô nước", defaultMonths: 1 },

  // 3. Thay linh kiện
  { id: "replace-keyboard", group: "parts", label: "Thay bàn phím", defaultMonths: 6 },
  { id: "replace-screen", group: "parts", label: "Thay màn hình", defaultMonths: 6 },
  { id: "replace-battery", group: "parts", label: "Thay pin", defaultMonths: 6 },
  { id: "replace-speaker", group: "parts", label: "Thay loa", defaultMonths: 3 },
  { id: "replace-shell-hinge", group: "parts", label: "Thay vỏ / Bản lề", defaultMonths: 3 },
  { id: "replace-charger", group: "parts", label: "Thay sạc / Adapter", defaultMonths: 6 },
  { id: "replace-fan", group: "parts", label: "Thay quạt tản nhiệt", defaultMonths: 3 },
  { id: "upgrade-ram", group: "parts", label: "Nâng cấp RAM", defaultMonths: 12 },
  { id: "upgrade-ssd", group: "parts", label: "Nâng cấp SSD", defaultMonths: 12 },
  { id: "replace-cable-jack", group: "parts", label: "Thay cáp màn / Jack sạc", defaultMonths: 3 },

  // 4. Bệnh laptop & Bảo dưỡng khác
  { id: "clean-paste", group: "other", label: "Vệ sinh + Tra keo tản nhiệt", defaultMonths: 1 },
  { id: "fix-wifi", group: "other", label: "Lỗi Wi-Fi / Bluetooth", defaultMonths: 3 },
  { id: "fix-touchpad", group: "other", label: "Lỗi Touchpad", defaultMonths: 3 },
  { id: "fix-ports", group: "other", label: "Lỗi cổng USB / HDMI / Type-C", defaultMonths: 3 },
  { id: "fix-cam-mic", group: "other", label: "Lỗi Camera / Micro", defaultMonths: 3 },
  { id: "fix-overheat", group: "other", label: "Máy nóng / Kêu to / Tự tắt", defaultMonths: 3 },
  { id: "data-recovery", group: "other", label: "Cứu dữ liệu ổ cứng", defaultMonths: 1 },
];

const GROUP_LABEL_MAP = new Map(REPAIR_GROUPS.map((g) => [g.id, g.label]));
const PRESET_MAP = new Map(REPAIR_PRESETS.map((p) => [p.id, p]));

/**
 * Tạo chuỗi tag chuẩn gắn vào `note` để sau này gom nhóm báo cáo thống kê chính xác
 * (VD: "[Phân loại sửa: Phần mềm, Thay linh kiện | Bệnh: Cài Windows, Thay bàn phím]").
 */
export function buildRepairStatTag(presetIds: string[]): string {
  const presets = presetIds
    .map((id) => PRESET_MAP.get(id))
    .filter((p): p is RepairPreset => Boolean(p));
  if (presets.length === 0) return "";
  const groups = Array.from(
    new Set(presets.map((p) => GROUP_LABEL_MAP.get(p.group) ?? p.group)),
  );
  const labels = presets.map((p) => p.label);
  return `[Phân loại sửa: ${groups.join(", ")} | Dịch vụ: ${labels.join(", ")}]`;
}
