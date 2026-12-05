/**
 * Tự động tạo mô tả ngắn & mô tả chi tiết (HTML) cơ bản từ thông số kỹ thuật
 * khi admin bỏ trống phần mô tả.
 */

export type SpecFieldMeta = {
  key: string;
  label?: string | null;
};

export type AutoDescriptionInput = {
  name: string;
  brandName?: string | null;
  categoryName?: string | null;
  specs: Record<string, string>;
  templateFields?: SpecFieldMeta[];
  giftNames?: string[];
};

const FALLBACK_LABELS: Record<string, string> = {
  cpu: "CPU",
  ram: "RAM",
  ssd: "Ổ cứng",
  storage: "Ổ cứng",
  hdd: "Ổ cứng",
  vga: "Card đồ họa",
  gpu: "Card đồ họa",
  screen: "Màn hình",
  display: "Màn hình",
  battery: "Pin",
  weight: "Trọng lượng",
  os: "Hệ điều hành",
  ports: "Cổng kết nối",
  condition: "Tình trạng",
  color: "Màu sắc",
  warranty: "Bảo hành",
  warranty_months: "Bảo hành",
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function collectSpecRows(
  specs: Record<string, string>,
  templateFields: SpecFieldMeta[] = [],
): Array<{ key: string; label: string; value: string }> {
  const rows: Array<{ key: string; label: string; value: string }> = [];
  const seen = new Set<string>();

  const push = (key: string, label: string, val: string | undefined) => {
    const trimmed = val?.trim();
    if (!trimmed || seen.has(key)) return;
    seen.add(key);
    rows.push({ key, label, value: trimmed });
  };

  for (const field of templateFields) {
    if (field.key === "warranty_months" || field.key === "warranty_end_date") continue;
    push(field.key, field.label?.trim() || FALLBACK_LABELS[field.key.toLowerCase()] || field.key, specs[field.key]);
  }

  for (const [key, val] of Object.entries(specs)) {
    if (key === "warranty_months" || key === "warranty_end_date") continue;
    push(key, FALLBACK_LABELS[key.toLowerCase()] || key, val);
  }

  // Nếu chưa có trường warranty nhưng có warranty_months
  if (!seen.has("warranty") && specs.warranty_months?.trim()) {
    push("warranty", "Bảo hành", `${specs.warranty_months.trim()} tháng`);
  }

  return rows;
}

function findSpecValue(rows: Array<{ key: string; label: string; value: string }>, patterns: string[]): string | null {
  for (const pat of patterns) {
    const hit = rows.find((r) => {
      const k = r.key.toLowerCase();
      const l = r.label.toLowerCase();
      return k === pat || k.includes(pat) || l.includes(pat);
    });
    if (hit) return hit.value;
  }
  return null;
}

function detectUsageHint(name: string, rows: Array<{ value: string }>): string {
  const text = `${name} ${rows.map((r) => r.value).join(" ")}`.toLowerCase();
  if (/gaming|rtx|gtx|rx\s?6|rx\s?7|rog|legion|nitro|tuf|victus|omen|katana|loq|predator/.test(text)) {
    return "chiến game mượt mà, xử lý đồ họa và dựng phim ổn định";
  }
  if (/macbook|air\b|zenbook|xps|gram|thinkpad x1|spectre|swift|ultrabook/.test(text)) {
    return "thiết kế gọn nhẹ, linh hoạt di chuyển cho công việc văn phòng và học tập";
  }
  if (/workstation|precision|zbook|thinkpad p|quadro|rtx a/.test(text)) {
    return "làm việc chuyên sâu với các phần mềm kỹ thuật, CAD và đồ họa nặng";
  }
  return "đáp ứng tốt nhu cầu học tập, làm việc văn phòng và giải trí hằng ngày";
}

export function buildAutoShortDescription(input: AutoDescriptionInput): string {
  const name = input.name.trim();
  if (!name) return "";

  const rows = collectSpecRows(input.specs, input.templateFields);
  const cpu = findSpecValue(rows, ["cpu", "vi xử lý", "chip"]);
  const ram = findSpecValue(rows, ["ram", "bộ nhớ"]);
  const storage = findSpecValue(rows, ["ssd", "storage", "ổ cứng", "hdd"]);
  const gpu = findSpecValue(rows, ["vga", "gpu", "card đồ họa", "đồ họa"]);
  const screen = findSpecValue(rows, ["screen", "display", "màn hình"]);

  const highlights: string[] = [];
  if (cpu) highlights.push(cpu);
  if (ram) highlights.push(/ram/i.test(ram) ? ram : `RAM ${ram}`);
  if (storage) highlights.push(/ssd|hdd|nvme|ổ cứng/i.test(storage) ? storage : `SSD ${storage}`);
  if (gpu) highlights.push(gpu);
  else if (screen) highlights.push(screen);

  if (highlights.length > 0) {
    return `${name} — ${highlights.slice(0, 4).join(" · ")}`;
  }

  const extras = [input.brandName, input.categoryName].filter(Boolean);
  return extras.length > 0 ? `${name} (${extras.join(" · ")})` : name;
}

export function buildAutoDescriptionHtml(input: AutoDescriptionInput): string {
  const name = input.name.trim();
  if (!name) return "";

  const rows = collectSpecRows(input.specs, input.templateFields);
  const cpu = findSpecValue(rows, ["cpu", "vi xử lý", "chip"]);
  const ram = findSpecValue(rows, ["ram", "bộ nhớ"]);
  const storage = findSpecValue(rows, ["ssd", "storage", "ổ cứng", "hdd"]);
  const gpu = findSpecValue(rows, ["vga", "gpu", "card đồ họa", "đồ họa"]);
  const screen = findSpecValue(rows, ["screen", "display", "màn hình"]);
  const warranty = findSpecValue(rows, ["warranty", "bảo hành"]);

  const summaryParts: string[] = [];
  if (cpu) summaryParts.push(`vi xử lý <strong>${escapeHtml(cpu)}</strong>`);
  if (ram) summaryParts.push(`bộ nhớ <strong>${escapeHtml(/ram/i.test(ram) ? ram : `RAM ${ram}`)}</strong>`);
  if (storage) summaryParts.push(`ổ cứng <strong>${escapeHtml(storage)}</strong>`);
  if (gpu) summaryParts.push(`đồ họa <strong>${escapeHtml(gpu)}</strong>`);
  if (screen) summaryParts.push(`màn hình <strong>${escapeHtml(screen)}</strong>`);

  const usageHint = detectUsageHint(name, rows);
  const brandIntro = input.brandName ? ` thuộc thương hiệu <strong>${escapeHtml(input.brandName)}</strong>` : "";

  const introSentence =
    summaryParts.length > 0
      ? `<strong>${escapeHtml(name)}</strong>${brandIntro} được trang bị ${summaryParts.join(", ")}, ${usageHint}.`
      : `<strong>${escapeHtml(name)}</strong>${brandIntro} là lựa chọn đáng cân nhắc, ${usageHint}.`;

  const sections: string[] = [];

  sections.push(
    `<section>\n  <h3>Tổng quan ${escapeHtml(name)}</h3>\n  <p>${introSentence}</p>\n</section>`,
  );

  if (rows.length > 0) {
    const trHtml = rows
      .map(
        (r) =>
          `      <tr>\n        <th>${escapeHtml(r.label)}</th>\n        <td>${escapeHtml(r.value)}</td>\n      </tr>`,
      )
      .join("\n");
    sections.push(
      `<section>\n  <h3>Thông số kỹ thuật</h3>\n  <table>\n    <tbody>\n${trHtml}\n    </tbody>\n  </table>\n</section>`,
    );
  }

  const notes: string[] = [];
  if (warranty) notes.push(`Bảo hành: <strong>${escapeHtml(warranty)}</strong>.`);
  if (input.giftNames && input.giftNames.length > 0) {
    notes.push(`Quà tặng kèm: <strong>${escapeHtml(input.giftNames.join(", "))}</strong>.`);
  }
  notes.push("Kiểm tra kỹ ngoại hình & chức năng trước khi giao, hỗ trợ cài đặt phần mềm cơ bản.");

  sections.push(
    `<section>\n  <h3>Cam kết &amp; Hỗ trợ</h3>\n  <ul>\n${notes.map((n) => `    <li>${n}</li>`).join("\n")}\n  </ul>\n</section>`,
  );

  return sections.join("\n");
}
