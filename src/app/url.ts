import { loadCurrentTheme, saveCurrentTheme } from "../art/storage";
import {
  cloneTheme,
  DEFAULT_THEME,
  parseThemeParam,
  serializeTheme,
  type Theme,
} from "../art/theme";
import { IMPERIAL_PALACE, type Mode, useAppStore } from "./store";

/**
 * URL スキーマ v=1（Phase 1: m/c/z/t）。写真 p・場所名 q は Phase 2-3。
 * 不正な値は項目ごとに既定値へ落とし、全体をエラーにしない。
 */
export interface UrlState {
  mode: Mode;
  center: [number, number];
  zoom: number;
  theme: Theme;
}

export const DEFAULT_URL_STATE: UrlState = {
  mode: "art",
  center: IMPERIAL_PALACE,
  zoom: 14,
  theme: cloneTheme(DEFAULT_THEME),
};

const MIN_ZOOM = 4;
const MAX_ZOOM = 18;

export function serializeUrlState(
  state: Omit<UrlState, "theme"> & { theme?: Theme },
): string {
  const params = new URLSearchParams({
    v: "1",
    m: state.mode,
    c: `${state.center[1].toFixed(5)},${state.center[0].toFixed(5)}`,
    z: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, state.zoom)).toFixed(2),
    t: serializeTheme(state.theme ?? DEFAULT_THEME),
  });
  return `?${params.toString()}`;
}

export function parseUrlState(search: string): UrlState {
  const params = new URLSearchParams(search);
  if (params.get("v") !== "1") {
    return { ...DEFAULT_URL_STATE, theme: cloneTheme(DEFAULT_THEME) };
  }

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

  const theme = parseThemeParam(params.get("t")) ?? cloneTheme(DEFAULT_THEME);

  return { mode, center, zoom, theme };
}

/**
 * 起動時に共有URLを store へ適用する。
 * 優先順位: 共有URLの t > 端末内保存の現在テーマ > 既定（北欧）。
 */
export function applyInitialUrlState(search: string): UrlState {
  const state = parseUrlState(search);
  const hasThemeParam = new URLSearchParams(search).has("t");
  const theme = hasThemeParam
    ? state.theme
    : (loadCurrentTheme() ?? state.theme);
  useAppStore.setState({
    mode: state.mode,
    center: state.center,
    zoom: state.zoom,
    theme,
  });
  return { ...state, theme };
}

/**
 * AppState の変更を URL（replaceState、履歴を汚さない）と
 * 端末内保存（現在テーマ）へ射影する。逆流は初期化時のみ。
 */
export function startUrlSync(): () => void {
  let last = "";
  return useAppStore.subscribe((s) => {
    const qs = serializeUrlState({
      mode: s.mode,
      center: s.center,
      zoom: s.zoom,
      theme: s.theme,
    });
    if (qs === last) return;
    last = qs;
    window.history.replaceState(null, "", qs);
    saveCurrentTheme(s.theme);
  });
}
