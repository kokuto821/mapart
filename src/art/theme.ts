/**
 * 配色テーマの核（技術仕様書 §4・§17）。
 * 7分類の色（#rrggbb）と表示オンオフ。プリセットも実体を持ち、
 * URL の t パラメータだけで配色が完全復元できる。
 */

export const CATEGORIES = [
  "background",
  "water",
  "green",
  "road",
  "building",
  "rail",
  "label",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  background: "背景・陸地",
  water: "水",
  green: "緑",
  road: "道路",
  building: "建物",
  rail: "鉄道",
  label: "文字",
};

export interface Theme {
  name: string;
  colors: Record<Category, string>;
  visible: Record<Category, boolean>;
}

const ALL_VISIBLE: Record<Category, boolean> = {
  background: true,
  water: true,
  green: true,
  road: true,
  building: true,
  rail: true,
  label: true,
};

function preset(
  name: string,
  colors: [string, string, string, string, string, string, string],
): Theme {
  // 引数順は §17 の表（背景/水/緑/建物/道路/鉄道/文字）
  const [background, water, green, building, road, rail, label] = colors;
  return {
    name,
    colors: { background, water, green, road, building, rail, label },
    visible: { ...ALL_VISIBLE },
  };
}

/** プリセット8テーマ（§17、試作から移植）。既定は先頭の「北欧」。 */
export const PRESET_THEMES: Theme[] = [
  preset("北欧", [
    "#f2efe9",
    "#a8c8d8",
    "#cfe0c3",
    "#d9d2c4",
    "#ffffff",
    "#8a94a0",
    "#3c4652",
  ]),
  preset("和紙と墨", [
    "#f5eeda",
    "#7d9db5",
    "#b7c4a5",
    "#cbbfa3",
    "#fffaf0",
    "#4a4238",
    "#33302a",
  ]),
  preset("ネオン夜景", [
    "#0b1026",
    "#123a6d",
    "#0f3d33",
    "#232a52",
    "#ff2e88",
    "#00e5ff",
    "#cfe8ff",
  ]),
  preset("シナモン", [
    "#eaf6fd",
    "#8fd3f4",
    "#cdeac0",
    "#ffffff",
    "#ffffff",
    "#f4a9c0",
    "#4a7fa5",
  ]),
  preset("夕焼け", [
    "#f7e3c3",
    "#e88ca0",
    "#d9a05b",
    "#c97b5a",
    "#fff3dd",
    "#7a3b4f",
    "#5c2e35",
  ]),
  preset("森と川", [
    "#eef3e4",
    "#3e92cc",
    "#7fb069",
    "#d8cfb8",
    "#ffffff",
    "#5a4a3a",
    "#2d4a32",
  ]),
  preset("版画モノクロ", [
    "#f7f5f0",
    "#9aa0a6",
    "#c9cdd1",
    "#2b2b2b",
    "#ffffff",
    "#111111",
    "#111111",
  ]),
  preset("ピスタチオ", [
    "#f3f0dc",
    "#a3c9a8",
    "#b5c86b",
    "#e5d8b0",
    "#fffdf2",
    "#8a6d3b",
    "#4c5a2a",
  ]),
];

export const DEFAULT_THEME: Theme = cloneTheme(PRESET_THEMES[0] as Theme);

export function cloneTheme(theme: Theme): Theme {
  return {
    name: theme.name,
    colors: { ...theme.colors },
    visible: { ...theme.visible },
  };
}

const COLOR_RE = /^#[0-9a-f]{6}$/;

export function isValidColor(value: unknown): value is string {
  return typeof value === "string" && COLOR_RE.test(value);
}

/** 任意の入力が Theme として妥当か検証し、妥当なら複製を返す。 */
export function validateTheme(value: unknown): Theme | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Partial<Theme>;
  if (typeof v.name !== "string" || v.name.length === 0) return null;
  if (typeof v.colors !== "object" || v.colors === null) return null;
  if (typeof v.visible !== "object" || v.visible === null) return null;
  for (const cat of CATEGORIES) {
    if (!isValidColor(v.colors[cat])) return null;
    if (typeof v.visible[cat] !== "boolean") return null;
  }
  return cloneTheme(v as Theme);
}

/**
 * URL 圧縮形式: 7色（#なし、CATEGORIES順）をハイフン連結し、
 * 表示フラグ7ビットを16進2桁で末尾に付ける。例: f2efe9-...-3c4652-7f
 */
export function serializeTheme(theme: Theme): string {
  const colors = CATEGORIES.map((cat) => theme.colors[cat].slice(1));
  let bits = 0;
  CATEGORIES.forEach((cat, i) => {
    if (theme.visible[cat]) bits |= 1 << i;
  });
  return [...colors, bits.toString(16).padStart(2, "0")].join("-");
}

export function parseThemeParam(param: string | null): Theme | null {
  if (!param) return null;
  const parts = param.split("-");
  if (parts.length !== CATEGORIES.length + 1) return null;
  const colors = {} as Record<Category, string>;
  for (let i = 0; i < CATEGORIES.length; i++) {
    const hex = `#${parts[i]}`;
    if (!isValidColor(hex)) return null;
    colors[CATEGORIES[i] as Category] = hex;
  }
  const bitsRaw = parts[CATEGORIES.length] as string;
  if (!/^[0-9a-f]{1,2}$/.test(bitsRaw)) return null;
  const bits = Number.parseInt(bitsRaw, 16);
  if (bits > 0x7f) return null;
  const visible = {} as Record<Category, boolean>;
  CATEGORIES.forEach((cat, i) => {
    visible[cat] = (bits & (1 << i)) !== 0;
  });
  const theme: Theme = { name: "カスタム", colors, visible };
  // プリセットと完全一致したら名前を復元する
  const match = PRESET_THEMES.find(
    (p) => serializeTheme(p) === serializeTheme(theme),
  );
  if (match) theme.name = match.name;
  return theme;
}

/** シード付き擬似乱数（変異の再現性のため）。 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToHsl(hex: string): [number, number, number] {
  const r = Number.parseInt(hex.slice(1, 3), 16) / 255;
  const g = Number.parseInt(hex.slice(3, 5), 16) / 255;
  const b = Number.parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return [h, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.min(1, Math.max(0, s));
  const lig = Math.min(1, Math.max(0, l));
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let rgb: [number, number, number];
  if (hue < 60) rgb = [c, x, 0];
  else if (hue < 120) rgb = [x, c, 0];
  else if (hue < 180) rgb = [0, c, x];
  else if (hue < 240) rgb = [0, x, c];
  else if (hue < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return `#${rgb
    .map((v) =>
      Math.round((v + m) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** 色を factor 倍に暗くする（casing・輪郭の派生色）。 */
export function darken(hex: string, factor: number): string {
  const [h, s, l] = hexToHsl(hex);
  return hslToHex(h, s, l * factor);
}

export interface MutationCandidate {
  theme: Theme;
  seed: number;
}

/**
 * 変異: 各色の色相・彩度・明度を小さく揺らした子孫候補を生成する。
 * 同じ seed からは同じ候補が再現される（テストで保証）。
 */
export function mutateTheme(
  base: Theme,
  seed: number,
  count = 6,
): MutationCandidate[] {
  const rand = mulberry32(seed);
  const candidates: MutationCandidate[] = [];
  for (let i = 0; i < count; i++) {
    const colors = {} as Record<Category, string>;
    for (const cat of CATEGORIES) {
      const [h, s, l] = hexToHsl(base.colors[cat]);
      colors[cat] = hslToHex(
        h + (rand() * 2 - 1) * 18,
        s + (rand() * 2 - 1) * 0.12,
        l + (rand() * 2 - 1) * 0.08,
      );
    }
    candidates.push({
      seed,
      theme: {
        name: `${base.name} 変異${i + 1}`,
        colors,
        visible: { ...base.visible },
      },
    });
  }
  return candidates;
}
