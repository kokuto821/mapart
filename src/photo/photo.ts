/**
 * 写真ベース（衛星・航空写真）と色変換・植生指数の核モジュール。
 * art モジュールとは独立を保つ（AEL 決定 art_photo_independent）。
 */

export type PhotoSource = "none" | "satellite" | "aerial";

export type ActivePhotoSource = Exclude<PhotoSource, "none">;

export type TransformId =
  | "none"
  | "infrared"
  | "posterize"
  | "hue"
  | "mono"
  | "exg"
  | "ngrdi"
  | "rgbvi";

export type SpectralIndexId = "exg" | "ngrdi" | "rgbvi";

export interface PhotoSourceSpec {
  readonly id: ActivePhotoSource;
  readonly label: string;
  readonly tileUrlPattern: string;
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly attribution: string;
}

export interface TransformSpec {
  readonly id: TransformId;
  readonly label: string;
  readonly mode: number;
}

export interface PhotoState {
  source: PhotoSource;
  transform: TransformId;
  strength: number;
}

export interface EffectivePhotoSource {
  source: PhotoSource;
  badge: string | null;
}

/** 衛星・航空写真タイルソースのレジストリ。 */
export const PHOTO_SOURCES: readonly PhotoSourceSpec[] = [
  {
    id: "satellite",
    label: "衛星",
    tileUrlPattern:
      "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg",
    minZoom: 0,
    maxZoom: 14,
    attribution:
      "EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016) CC BY 4.0",
  },
  {
    id: "aerial",
    label: "航空写真",
    tileUrlPattern:
      "https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg",
    minZoom: 14,
    maxZoom: 18,
    attribution: "出典：国土地理院（地理院タイル）",
  },
];

/** 8種の色変換レジストリ。mode はシェーダー uniform 用の整数 0..7。 */
export const TRANSFORMS: readonly TransformSpec[] = [
  { id: "none", label: "無変換", mode: 0 },
  { id: "infrared", label: "赤外線風", mode: 1 },
  { id: "posterize", label: "版画", mode: 2 },
  { id: "hue", label: "色相回転", mode: 3 },
  { id: "mono", label: "モノクロ", mode: 4 },
  { id: "exg", label: "ExG", mode: 5 },
  { id: "ngrdi", label: "NGRDI", mode: 6 },
  { id: "rgbvi", label: "RGBVI", mode: 7 },
];

export const DEFAULT_PHOTO: PhotoState = {
  source: "none",
  transform: "none",
  strength: 1,
};

const PHOTO_SOURCE_SET: ReadonlySet<string> = new Set<PhotoSource>([
  "none",
  "satellite",
  "aerial",
]);

const TRANSFORM_ID_SET: ReadonlySet<string> = new Set<TransformId>(
  TRANSFORMS.map((t) => t.id),
);

export function isPhotoSource(v: unknown): v is PhotoSource {
  return typeof v === "string" && PHOTO_SOURCE_SET.has(v);
}

export function isTransformId(v: unknown): v is TransformId {
  return typeof v === "string" && TRANSFORM_ID_SET.has(v);
}

/** 変換の強さを 0..1 に丸める。NaN は既定値 1 を返す。 */
export function clampStrength(v: number): number {
  if (Number.isNaN(v)) return 1;
  if (v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

/**
 * RGB 植生指数の値を計算する（出典: Awesome Spectral Indices）。
 * - ExG:   2g - r - b
 * - NGRDI: (g - r) / (g + r)（分母 0 なら 0）
 * - RGBVI: (g^2 - r*b) / (g^2 + r*b)（分母 0 なら 0）
 */
export function indexValue(
  id: SpectralIndexId,
  r: number,
  g: number,
  b: number,
): number {
  switch (id) {
    case "exg":
      return 2 * g - r - b;
    case "ngrdi": {
      const denom = g + r;
      if (denom === 0) return 0;
      return (g - r) / denom;
    }
    case "rgbvi": {
      const gg = g * g;
      const rb = r * b;
      const denom = gg + rb;
      if (denom === 0) return 0;
      return (gg - rb) / denom;
    }
  }
}

/**
 * 現在のズームに応じて実際に描画する写真ソースとバッジ文言を解決する。
 * - none: そのまま、バッジなし
 * - satellite: そのまま、zoom > 14 なら「衛星（拡大表示）」
 * - aerial: zoom < 14 なら satellite にフォールバックし「衛星表示中」、zoom >= 14 はそのままバッジなし
 */
export function effectivePhotoSource(
  source: PhotoSource,
  zoom: number,
): EffectivePhotoSource {
  if (source === "none") {
    return { source: "none", badge: null };
  }
  if (source === "satellite") {
    return {
      source: "satellite",
      badge: zoom > 14 ? "衛星（拡大表示）" : null,
    };
  }
  if (zoom < 14) {
    return { source: "satellite", badge: "衛星表示中" };
  }
  return { source: "aerial", badge: null };
}
