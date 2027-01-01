import { loadCurrentTheme, saveCurrentTheme } from "../art/storage";
import {
  cloneTheme,
  DEFAULT_THEME,
  parseThemeParam,
  serializeTheme,
  type Theme,
} from "../art/theme";
import {
  clampStrength,
  DEFAULT_PHOTO,
  isTransformId,
  type PhotoState,
} from "../photo/photo";
import { IMPERIAL_PALACE, type Mode, useAppStore } from "./store";

/**
 * URL スキーマ v=1（m/c/z/t/p/q）。p は sat:exg:0.80 形式、q は選択場所名。
 * 不正な値は項目ごとに既定値へ落とし、全体をエラーにしない。
 */
export interface UrlState {
  mode: Mode;
  center: [number, number];
  zoom: number;
  theme: Theme;
  photo: PhotoState;
  placeName: string | null;
}

export const DEFAULT_URL_STATE: UrlState = {
  mode: "art",
  center: IMPERIAL_PALACE,
  zoom: 14,
  theme: cloneTheme(DEFAULT_THEME),
  photo: { ...DEFAULT_PHOTO },
  placeName: null,
};

const MIN_ZOOM = 4;
const MAX_ZOOM = 18;

export function serializeUrlState(
  state: Omit<UrlState, "theme" | "photo" | "placeName"> & {
    theme?: Theme;
    photo?: PhotoState;
    placeName?: string | null;
  },
): string {
  const params = new URLSearchParams({
    v: "1",
    m: state.mode,
    c: `${state.center[1].toFixed(5)},${state.center[0].toFixed(5)}`,
    z: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, state.zoom)).toFixed(2),
    t: serializeTheme(state.theme ?? DEFAULT_THEME),
  });
  const photo = state.photo ?? DEFAULT_PHOTO;
  if (photo.source !== "none") {
    const src = photo.source === "satellite" ? "sat" : "aer";
    params.set(
      "p",
      `${src}:${photo.transform}:${clampStrength(photo.strength).toFixed(2)}`,
    );
  }
  if (state.placeName) params.set("q", state.placeName);
  return `?${params.toString()}`;
}

/** p パラメータを項目ごとに検証する。不正な項目だけ既定値へ落とす。 */
function parsePhotoParam(raw: string | null): PhotoState {
  if (!raw) return { ...DEFAULT_PHOTO };
  const [src, transform, strength] = raw.split(":");
  if (src !== "sat" && src !== "aer") return { ...DEFAULT_PHOTO };
  return {
    source: src === "sat" ? "satellite" : "aerial",
    transform: isTransformId(transform) ? transform : "none",
    strength: clampStrength(strength?.trim() ? Number(strength) : Number.NaN),
  };
}

export function parseUrlState(search: string): UrlState {
  const params = new URLSearchParams(search);
  if (params.get("v") !== "1") {
    return {
      ...DEFAULT_URL_STATE,
      theme: cloneTheme(DEFAULT_THEME),
      photo: { ...DEFAULT_PHOTO },
      placeName: null,
    };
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
  const photo = parsePhotoParam(params.get("p"));

  const q = params.get("q")?.trim();
  return { mode, center, zoom, theme, photo, placeName: q ? q : null };
}

const LAST_STATE_KEY = "mapart:last-state";
const GEO_ASKED_KEY = "mapart:geo-asked";

interface LastState {
  mode: Mode;
  center: [number, number];
  zoom: number;
}

function loadLastState(): LastState | null {
  try {
    const raw = localStorage.getItem(LAST_STATE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<LastState>;
    if (
      Array.isArray(v.center) &&
      v.center.length === 2 &&
      v.center.every((n) => typeof n === "number" && Number.isFinite(n)) &&
      Math.abs(v.center[0] as number) <= 180 &&
      Math.abs(v.center[1] as number) <= 90 &&
      typeof v.zoom === "number" &&
      Number.isFinite(v.zoom)
    ) {
      return {
        mode: v.mode === "map" ? "map" : "art",
        center: [v.center[0] as number, v.center[1] as number],
        zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.zoom)),
      };
    }
  } catch {
    // 壊れた保存は無視する（部分障害隔離）
  }
  return null;
}

function saveLastState(state: LastState): void {
  try {
    localStorage.setItem(LAST_STATE_KEY, JSON.stringify(state));
  } catch {
    // 保存できなくても表示は止めない
  }
}

/**
 * 起動時に初期状態を store へ適用する。
 * 優先順位: 共有URL > 端末内保存（前回状態）> 現在地（許可時）> 皇居。
 * 現在地は初回のみ聞く。戻り値 needsGeolocation が true のときだけ
 * 呼び出し側が geolocation を求める（拒否後は二度と自動で聞かない）。
 */
export function applyInitialUrlState(
  search: string,
): UrlState & { needsGeolocation: boolean } {
  const params = new URLSearchParams(search);
  const state = parseUrlState(search);
  const hasThemeParam = params.has("t");
  const theme = hasThemeParam
    ? state.theme
    : (loadCurrentTheme() ?? state.theme);
  const hasSharedView =
    params.get("v") === "1" &&
    (params.has("c") || params.has("m") || params.has("z"));
  const last = hasSharedView ? null : loadLastState();
  const view = last ?? state;
  useAppStore.setState({
    mode: view.mode,
    center: view.center,
    zoom: view.zoom,
    theme,
    photo: state.photo,
    placeName: state.placeName,
  });
  let geoAsked = false;
  try {
    geoAsked = localStorage.getItem(GEO_ASKED_KEY) === "1";
    if (!geoAsked) {
      // 書き込めない環境では「聞いた」記録が残らず毎回聞くことになるため聞かない
      localStorage.setItem(GEO_ASKED_KEY, "0");
      localStorage.removeItem(GEO_ASKED_KEY);
    }
  } catch {
    geoAsked = true;
  }
  return {
    ...state,
    mode: view.mode,
    center: view.center,
    zoom: view.zoom,
    theme,
    needsGeolocation: !hasSharedView && !last && !geoAsked,
  };
}

/** 起動時の現在地取得（初回のみ）。許可時は中心へ、拒否・失敗時は皇居のまま。 */
export function requestInitialGeolocation(): void {
  try {
    localStorage.setItem(GEO_ASKED_KEY, "1");
  } catch {
    // 保存できなくても取得自体は試みる
  }
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const s = useAppStore.getState();
      // 取得待ちの間にユーザーが操作していたら奪わない
      if (
        s.selectedPlace ||
        s.activeTab !== null ||
        s.center[0] !== IMPERIAL_PALACE[0] ||
        s.center[1] !== IMPERIAL_PALACE[1]
      ) {
        return;
      }
      useAppStore.setState({ mode: "art" });
      useAppStore.getState().requestMove({
        center: [pos.coords.longitude, pos.coords.latitude],
        zoom: 14,
      });
    },
    () => {
      // 拒否・失敗: 皇居フォールバックのまま。再要求はボタンからのみ
    },
    { timeout: 10000 },
  );
}

/**
 * AppState の変更を URL（replaceState、履歴を汚さない）と
 * 端末内保存（現在テーマ）へ射影する。逆流は初期化時のみ。
 */
export function startUrlSync(): () => void {
  let last = "";
  return useAppStore.subscribe((s) => {
    if (s.exporting !== null) return;
    const qs = serializeUrlState({
      mode: s.mode,
      center: s.center,
      zoom: s.zoom,
      theme: s.theme,
      photo: s.photo,
      placeName: s.selectedPlace?.name ?? s.placeName,
    });
    if (qs === last) return;
    last = qs;
    window.history.replaceState(null, "", qs);
    saveCurrentTheme(s.theme);
    saveLastState({ mode: s.mode, center: s.center, zoom: s.zoom });
  });
}
