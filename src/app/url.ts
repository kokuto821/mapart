import { IMPERIAL_PALACE, type Mode, useAppStore } from "./store";

/**
 * URL スキーマ v=1 の雛形（Phase 0: m/c/z のみ）。
 * テーマ t・写真 p・場所名 q は Phase 1-3 で追加する。
 * 不正な値は項目ごとに既定値へ落とし、全体をエラーにしない。
 */
export interface UrlState {
  mode: Mode;
  center: [number, number];
  zoom: number;
}

export const DEFAULT_URL_STATE: UrlState = {
  mode: "art",
  center: IMPERIAL_PALACE,
  zoom: 14,
};

const MIN_ZOOM = 4;
const MAX_ZOOM = 18;

export function serializeUrlState(state: UrlState): string {
  const params = new URLSearchParams({
    v: "1",
    m: state.mode,
    c: `${state.center[1].toFixed(5)},${state.center[0].toFixed(5)}`,
    z: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, state.zoom)).toFixed(2),
  });
  return `?${params.toString()}`;
}

export function parseUrlState(search: string): UrlState {
  const params = new URLSearchParams(search);
  if (params.get("v") !== "1") return { ...DEFAULT_URL_STATE };

  const mode: Mode = params.get("m") === "map" ? "map" : "art";

  let center = DEFAULT_URL_STATE.center;
  const c = params.get("c");
  if (c) {
    const [latRaw, lngRaw] = c.split(",");
    const lat = latRaw ? Number(latRaw) : Number.NaN;
    const lng = lngRaw ? Number(lngRaw) : Number.NaN;
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lng) <= 180
    ) {
      center = [lng, lat];
    }
  }

  let zoom = DEFAULT_URL_STATE.zoom;
  const z = Number(params.get("z"));
  if (Number.isFinite(z) && z >= MIN_ZOOM && z <= MAX_ZOOM) {
    zoom = z;
  }

  return { mode, center, zoom };
}

/** 起動時に共有URLを store へ適用する（Phase 0: m/c/z のみ）。 */
export function applyInitialUrlState(search: string): UrlState {
  const state = parseUrlState(search);
  useAppStore.setState({
    mode: state.mode,
    center: state.center,
    zoom: state.zoom,
  });
  return state;
}
