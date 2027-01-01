import type maplibregl from "maplibre-gl";

/** 単一MapLibreインスタンスの受け渡し口（書き出し等が参照する）。 */
let current: maplibregl.Map | null = null;

export function setMapInstance(map: maplibregl.Map | null): void {
  current = map;
}

export function getMapInstance(): maplibregl.Map | null {
  return current;
}
