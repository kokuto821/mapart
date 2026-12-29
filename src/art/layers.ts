import layerCategories from "./layer-categories.json";
import { type Category, darken, type Theme } from "./theme";

/**
 * Liberty スタイル111レイヤーの7分類写像（スパイク3で網羅性実測、未分類0）。
 * 写像表は layer-categories.json の1か所に集約し、
 * scripts/check-layer-coverage.mjs が CI で網羅性を機械検査する。
 * 未知レイヤーは元の色のまま残す（スタイル更新で壊れない）。
 */

export type LayerCategory = Category | "hide";

const TABLE = layerCategories as Record<string, LayerCategory>;

export function classifyLayer(layerId: string): LayerCategory | null {
  return TABLE[layerId] ?? null;
}

export function checkLayerCoverage(layerIds: string[]): {
  unclassified: string[];
  counts: Record<LayerCategory, number>;
} {
  const counts: Record<LayerCategory, number> = {
    background: 0,
    water: 0,
    green: 0,
    road: 0,
    building: 0,
    rail: 0,
    label: 0,
    hide: 0,
  };
  const unclassified: string[] = [];
  for (const id of layerIds) {
    const cat = classifyLayer(id);
    if (cat === null) unclassified.push(id);
    else counts[cat] += 1;
  }
  return { unclassified, counts };
}

/**
 * paint に色キーを持たず再配色できない部品（2026-12-29 決定でアート表示では非表示）:
 * 道路番号シールド×3、一方通行矢印×2、湿地・歩行者パターン×2。
 */
export const NON_RECOLORABLE_HIDE: ReadonlySet<string> = new Set([
  "highway-shield-non-us",
  "highway-shield-us-interstate",
  "road_shield_us",
  "road_one_way_arrow",
  "road_one_way_arrow_opposite",
  "landcover_wetland",
  "road_area_pattern",
]);

/** POIアイコンだけを消し、文字は残すレイヤー。 */
const POI_ICON_LAYERS: ReadonlySet<string> = new Set([
  "poi_r20",
  "poi_r7",
  "poi_r1",
  "poi_transit",
]);

const BOUNDARY_LAYERS: ReadonlySet<string> = new Set([
  "boundary_3",
  "boundary_2",
  "boundary_disputed",
]);

/** テーマ適用に必要な MapLibre の最小インターフェース（テスト可能にするため）。 */
export interface ThemeMapLike {
  getStyle(): { layers?: { id: string; type: string }[] } | undefined;
  setPaintProperty(layerId: string, property: string, value: unknown): void;
  setLayoutProperty(layerId: string, property: string, value: unknown): void;
}

export interface ApplyThemeResult {
  applied: number;
  hidden: number;
  unknown: string[];
}

/**
 * テーマをスタイルレイヤーへ適用する（setPaintProperty、スタイル差し替えなし）。
 * casing と fill 輪郭は分類色を暗くした派生色、文字ハローは背景色。
 */
export function applyTheme(
  map: ThemeMapLike,
  theme: Theme,
  options: { boundaryVisible?: boolean } = {},
): ApplyThemeResult {
  const layers = map.getStyle()?.layers;
  if (!layers) return { applied: 0, hidden: 0, unknown: [] };
  let applied = 0;
  let hidden = 0;
  const unknown: string[] = [];

  for (const layer of layers) {
    const cat = classifyLayer(layer.id);
    if (cat === null) {
      unknown.push(layer.id);
      continue;
    }
    if (NON_RECOLORABLE_HIDE.has(layer.id) || layer.id === "natural_earth") {
      map.setLayoutProperty(layer.id, "visibility", "none");
      hidden += 1;
      continue;
    }
    if (BOUNDARY_LAYERS.has(layer.id)) {
      const show = options.boundaryVisible === true;
      map.setLayoutProperty(layer.id, "visibility", show ? "visible" : "none");
      if (!show) hidden += 1;
      continue;
    }
    if (cat === "hide") {
      map.setLayoutProperty(layer.id, "visibility", "none");
      hidden += 1;
      continue;
    }
    map.setLayoutProperty(
      layer.id,
      "visibility",
      theme.visible[cat] ? "visible" : "none",
    );
    if (!theme.visible[cat]) {
      hidden += 1;
      continue;
    }
    const color = theme.colors[cat];
    const derived = darken(color, 0.82);
    switch (layer.type) {
      case "background":
        map.setPaintProperty(layer.id, "background-color", color);
        break;
      case "fill":
        map.setPaintProperty(layer.id, "fill-color", color);
        // 輪郭色は元スタイルで持つレイヤー（park/building）だけ派生色にする
        if (layer.id === "park" || layer.id === "building") {
          map.setPaintProperty(layer.id, "fill-outline-color", derived);
        }
        break;
      case "fill-extrusion":
        map.setPaintProperty(layer.id, "fill-extrusion-color", color);
        break;
      case "line":
        map.setPaintProperty(
          layer.id,
          "line-color",
          layer.id.endsWith("_casing") ? derived : color,
        );
        break;
      case "symbol":
        map.setPaintProperty(layer.id, "text-color", theme.colors.label);
        map.setPaintProperty(
          layer.id,
          "text-halo-color",
          theme.colors.background,
        );
        if (POI_ICON_LAYERS.has(layer.id)) {
          map.setLayoutProperty(layer.id, "icon-image", "");
        }
        break;
      default:
        continue;
    }
    applied += 1;
  }
  return { applied, hidden, unknown };
}
