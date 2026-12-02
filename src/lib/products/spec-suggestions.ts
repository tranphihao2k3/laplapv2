/**
 * Dữ liệu gợi ý thông số kỹ thuật (gán cứng + kết hợp dữ liệu động từ sản phẩm hiện có).
 * Bạn có thể thêm/sửa trực tiếp các giá trị trong `HARDCODED_SPEC_SUGGESTIONS` bên dưới
 * để khi gõ ở form thêm/sửa sản phẩm chỉ cần nhấn Tab để tự điền nhanh.
 */

export const HARDCODED_SPEC_SUGGESTIONS: Record<string, string[]> = {
  cpu: [
    "Intel Core i5-1235U",
    "Intel Core i5-12450H",
    "Intel Core i5-13420H",
    "Intel Core i5-13500H",
    "Intel Core i7-11800H",
    "Intel Core i7-12650H",
    "Intel Core i7-12700H",
    "Intel Core i7-13620H",
    "Intel Core i7-13700H",
    "Intel Core i7-14650HX",
    "Intel Core i9-13900H",
    "Intel Core i9-14900HX",
    "Intel Core Ultra 5 125H",
    "Intel Core Ultra 7 155H",
    "Intel Core Ultra 9 185H",
    "AMD Ryzen 5 5500U",
    "AMD Ryzen 5 7535HS",
    "AMD Ryzen 7 5800H",
    "AMD Ryzen 7 6800H",
    "AMD Ryzen 7 7735HS",
    "AMD Ryzen 7 7840HS",
    "AMD Ryzen 7 8845HS",
    "AMD Ryzen 9 7940HS",
    "Apple M1",
    "Apple M2",
    "Apple M3",
    "Apple M3 Pro",
    "Apple M4",
  ],
  ram: [
    "8GB DDR4 3200MHz",
    "16GB DDR4 3200MHz",
    "16GB DDR5 4800MHz",
    "16GB DDR5 5200MHz",
    "16GB DDR5 5600MHz",
    "16GB LPDDR5",
    "32GB DDR5 4800MHz",
    "32GB DDR5 5600MHz",
    "32GB LPDDR5X",
    "64GB DDR5 5600MHz",
  ],
  storage: [
    "256GB SSD NVMe PCIe",
    "512GB SSD NVMe PCIe Gen 4",
    "1TB SSD NVMe PCIe Gen 4",
    "2TB SSD NVMe PCIe Gen 4",
  ],
  vga: [
    "Intel Iris Xe Graphics",
    "Intel Arc Graphics",
    "AMD Radeon Graphics",
    "NVIDIA GeForce GTX 1650 4GB",
    "NVIDIA GeForce RTX 2050 4GB",
    "NVIDIA GeForce RTX 3050 4GB",
    "NVIDIA GeForce RTX 3050 6GB",
    "NVIDIA GeForce RTX 3060 6GB",
    "NVIDIA GeForce RTX 4050 6GB",
    "NVIDIA GeForce RTX 4060 8GB",
    "NVIDIA GeForce RTX 4070 8GB",
    "NVIDIA GeForce RTX 4080 12GB",
    "NVIDIA RTX A1000 6GB",
    "NVIDIA RTX A2000 8GB",
  ],
  screen: [
    "14 inch FHD (1920x1080) IPS",
    "14 inch FHD+ (1920x1200) IPS",
    "14 inch 2.8K OLED 120Hz",
    "15.6 inch FHD (1920x1080) IPS 144Hz",
    "15.6 inch FHD (1920x1080) IPS 165Hz",
    "15.6 inch QHD (2560x1440) 165Hz",
    "16 inch FHD+ (1920x1200) 144Hz",
    "16 inch QHD+ (2560x1600) 165Hz",
    "16 inch QHD+ (2560x1600) 240Hz",
    "13.3 inch Retina / IPS",
    "17.3 inch FHD 144Hz",
  ],
  battery: [
    "3 Cell 45Wh",
    "3 Cell 52.5Wh",
    "4 Cell 60Wh",
    "4 Cell 72Wh",
    "4 Cell 80Wh",
    "4 Cell 90Wh",
    "6 Cell 99.9Wh",
    "Sử dụng thực tế 3 - 5 giờ",
    "Sử dụng thực tế 4 - 6 giờ",
    "Sử dụng thực tế 6 - 8 giờ",
  ],
  keyboard: [
    "LED đơn sắc trắng",
    "LED RGB 4 vùng",
    "LED RGB Per-Key",
    "Không đèn nền",
    "Chiclet có phím số phụ (Numpad)",
  ],
  warranty: [
    "6 tháng tại LapLap",
    "12 tháng tại LapLap",
    "12 tháng chính hãng",
    "24 tháng chính hãng",
    "Bao test 7 ngày, bảo hành 6 tháng",
    "Bao test 7 ngày, bảo hành 12 tháng",
  ],
  weight: [
    "1.2 kg",
    "1.35 kg",
    "1.45 kg",
    "1.6 kg",
    "1.8 kg",
    "2.1 kg",
    "2.3 kg",
    "2.5 kg",
  ],
  os: [
    "Windows 11 Home bản quyền",
    "Windows 11 Pro bản quyền",
    "Windows 10 Pro",
    "macOS",
  ],
};

const KEY_ALIASES: Array<{ bucket: keyof typeof HARDCODED_SPEC_SUGGESTIONS; patterns: RegExp }> = [
  { bucket: "cpu", patterns: /\b(cpu|processor|vi xử lý|chip)\b/i },
  { bucket: "ram", patterns: /\b(ram|memory|bộ nhớ)\b/i },
  { bucket: "storage", patterns: /\b(storage|ssd|hdd|disk|ổ cứng|lưu trữ)\b/i },
  { bucket: "vga", patterns: /\b(vga|gpu|graphics|card|đồ họa)\b/i },
  { bucket: "screen", patterns: /\b(screen|display|monitor|panel|màn hình)\b/i },
  { bucket: "battery", patterns: /\b(battery|pin|thời lượng pin)\b/i },
  { bucket: "keyboard", patterns: /\b(keyboard|bàn phím|đèn phím)\b/i },
  { bucket: "warranty", patterns: /\b(warranty|bảo hành)\b/i },
  { bucket: "weight", patterns: /\b(weight|trọng lượng|cân nặng)\b/i },
  { bucket: "os", patterns: /\b(os|system|hệ điều hành)\b/i },
];

/**
 * Trả về danh sách gợi ý đã gộp (dữ liệu động từ sản phẩm có sẵn + dữ liệu gán cứng),
 * loại bỏ trùng lặp không phân biệt hoa/thường.
 */
export function getSpecSuggestionsForField(
  fieldKey: string,
  fieldLabel: string | undefined,
  dynamicValues: string[],
): string[] {
  const haystack = `${fieldKey} ${fieldLabel ?? ""}`;
  const hardcoded: string[] = [];

  if (HARDCODED_SPEC_SUGGESTIONS[fieldKey]) {
    hardcoded.push(...HARDCODED_SPEC_SUGGESTIONS[fieldKey]);
  }
  for (const { bucket, patterns } of KEY_ALIASES) {
    if (patterns.test(haystack)) {
      hardcoded.push(...(HARDCODED_SPEC_SUGGESTIONS[bucket] ?? []));
    }
  }

  const seen = new Set<string>();
  const merged: string[] = [];

  // Ưu tiên dữ liệu gán cứng trước, sau đó bổ sung giá trị động từ các sản phẩm đã tạo
  for (const item of [...hardcoded, ...dynamicValues]) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const norm = trimmed.toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);
    merged.push(trimmed);
  }

  return merged;
}

/**
 * Tìm gợi ý khớp nhất cho chuỗi đang nhập:
 * 1. Khớp tiền tố (bắt đầu bằng chuỗi đang nhập) — ưu tiên cao nhất để hiện ghost text inline.
 * 2. Khớp chứa (chứa chuỗi đang nhập) — ví dụ gõ "4060" -> "NVIDIA GeForce RTX 4060 8GB".
 */
export function findBestSpecMatches(
  query: string,
  suggestions: string[],
  maxResults = 6,
): { best: string | null; isPrefix: boolean; matches: string[] } {
  const q = query.trim().toLowerCase();
  if (!q) return { best: null, isPrefix: false, matches: [] };

  const prefixMatches: string[] = [];
  const containsMatches: string[] = [];

  for (const s of suggestions) {
    const lower = s.toLowerCase();
    if (lower === q) continue;
    if (lower.startsWith(q)) {
      prefixMatches.push(s);
    } else if (lower.includes(q)) {
      containsMatches.push(s);
    }
  }

  const matches = [...prefixMatches, ...containsMatches].slice(0, maxResults);
  if (matches.length === 0) {
    return { best: null, isPrefix: false, matches: [] };
  }

  return {
    best: matches[0],
    isPrefix: prefixMatches.length > 0 && matches[0] === prefixMatches[0],
    matches,
  };
}
