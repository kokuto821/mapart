/**
 * PNGポスター書き出しの純粋ロジック（DOM非依存）。
 * 他ドメインモジュール（art/photo/app/components/map/search）に依存しない。
 */

export type PosterPresetId = "square" | "portrait" | "landscape";

export interface Size {
  width: number;
  height: number;
}

export interface PosterPreset {
  readonly id: PosterPresetId;
  readonly label: string;
  readonly width: number;
  readonly height: number;
}

export type PhotoSource = "none" | "satellite" | "aerial";

export type TransformId =
  | "none"
  | "infrared"
  | "posterize"
  | "hue"
  | "mono"
  | "exg"
  | "ngrdi"
  | "rgbvi";

const PRESET_SIZES: Readonly<Record<PosterPresetId, Readonly<Size>>> = {
  square: { width: 2048, height: 2048 },
  portrait: { width: 1536, height: 2048 },
  landscape: { width: 2048, height: 1152 },
};

export const POSTER_PRESETS: readonly PosterPreset[] = [
  { id: "square", label: "正方形", ...PRESET_SIZES.square },
  { id: "portrait", label: "縦3:4", ...PRESET_SIZES.portrait },
  { id: "landscape", label: "横16:9", ...PRESET_SIZES.landscape },
];

export function presetSize(id: PosterPresetId): Size {
  const { width, height } = PRESET_SIZES[id];
  return { width, height };
}

export function zoomCorrection(view: Size, target: Size): number {
  if (
    !Number.isFinite(view.width) ||
    !Number.isFinite(view.height) ||
    !Number.isFinite(target.width) ||
    !Number.isFinite(target.height) ||
    view.width <= 0 ||
    view.height <= 0 ||
    target.width <= 0 ||
    target.height <= 0
  ) {
    return 0;
  }
  const scale = Math.min(
    target.width / view.width,
    target.height / view.height,
  );
  if (!Number.isFinite(scale) || scale <= 0) {
    return 0;
  }
  return Math.log2(scale);
}

const FORBIDDEN_FILENAME_CHARS = new Set([
  "/",
  "\\",
  ":",
  "*",
  "?",
  '"',
  "<",
  ">",
  "|",
]);

function sanitizeFilenamePart(
  raw: string | null | undefined,
  fallback: string,
): string {
  if (!raw) return fallback;
  let cleaned = "";
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 0;
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) continue;
    if (FORBIDDEN_FILENAME_CHARS.has(ch)) continue;
    cleaned += ch;
  }
  const trimmed = cleaned.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

export function posterFilename(
  place: string | null | undefined,
  theme: string | null | undefined,
): string {
  const safePlace = sanitizeFilenamePart(place, "地図");
  const safeTheme = sanitizeFilenamePart(theme, "テーマ");
  return `mapart_${safePlace}_${safeTheme}.png`;
}

export function captionText(
  place: string | null | undefined,
  center: readonly [number, number],
): string {
  const [lng, lat] = center;
  const coords = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  const trimmed = place?.trim() ?? "";
  return trimmed.length > 0 ? `${trimmed} · ${coords}` : coords;
}

const MAP_ATTRIBUTION = "© OpenStreetMap contributors / OpenFreeMap";
const SATELLITE_ATTRIBUTION =
  "EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016) CC BY 4.0";
const AERIAL_ATTRIBUTION = "出典：国土地理院（地理院タイル）";
const SPECTRAL_INDEX_ATTRIBUTION = "指数定義: Awesome Spectral Indices";

export function attributionLines(
  source: PhotoSource,
  transform: TransformId,
): string[] {
  const lines: string[] = [MAP_ATTRIBUTION];
  if (source === "satellite") {
    lines.push(SATELLITE_ATTRIBUTION);
  } else if (source === "aerial") {
    lines.push(AERIAL_ATTRIBUTION);
  }
  if (transform === "exg" || transform === "ngrdi" || transform === "rgbvi") {
    lines.push(SPECTRAL_INDEX_ATTRIBUTION);
  }
  return lines;
}

const BLANK_TOLERANCE = 2;

export function isBlankPixels(pixels: Uint8ClampedArray): boolean {
  if (pixels.length < 4) return true;
  const r0 = pixels[0] ?? 0;
  const g0 = pixels[1] ?? 0;
  const b0 = pixels[2] ?? 0;
  const a0 = pixels[3] ?? 0;
  let allTransparent = a0 === 0;
  let uniform = true;
  for (let i = 4; i + 3 < pixels.length; i += 4) {
    const r = pixels[i] ?? 0;
    const g = pixels[i + 1] ?? 0;
    const b = pixels[i + 2] ?? 0;
    const a = pixels[i + 3] ?? 0;
    if (a > 0) {
      allTransparent = false;
    }
    if (
      Math.abs(r - r0) > BLANK_TOLERANCE ||
      Math.abs(g - g0) > BLANK_TOLERANCE ||
      Math.abs(b - b0) > BLANK_TOLERANCE ||
      Math.abs(a - a0) > BLANK_TOLERANCE
    ) {
      uniform = false;
    }
    if (!allTransparent && !uniform) {
      return false;
    }
  }
  return allTransparent || uniform;
}
