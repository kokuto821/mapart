import { create } from "zustand";
import {
  type Category,
  cloneTheme,
  DEFAULT_THEME,
  type Theme,
} from "../art/theme";
import {
  clampStrength,
  DEFAULT_PHOTO,
  type PhotoSource,
  type PhotoState,
  type TransformId,
} from "../photo/photo";
import type { Place } from "../search/search";

export type Mode = "art" | "map";
export type Tab = "layers" | "art" | "settings" | "place";
/** [経度, 緯度] の順（MapLibre準拠）。URLの c は緯度,経度で逆順なので注意。 */
export type LngLat = [lng: number, lat: number];

/** UIから地図への移動要求。MapView が購読して easeTo する。 */
export interface PendingMove {
  center: LngLat;
  zoom: number;
  bearing: number;
  pitch: number;
  seq: number;
}

export interface AppState {
  mode: Mode;
  center: LngLat;
  zoom: number;
  bearing: number;
  pitch: number;
  pendingMove: PendingMove | null;
  activeTab: Tab | null;
  /** 現在の配色テーマ（プリセットでも実体を持つ）。 */
  theme: Theme;
  /** 境界線レイヤーの表示（テーマの7分類とは別枠）。 */
  boundaryVisible: boolean;
  /** 写真ベースと色変換（Phase 2）。 */
  photo: PhotoState;
  /** 選択中の場所（検索結果・詳細）。モード切替でも保持する。 */
  selectedPlace: Place | null;
  /** 地図ピン表示用の検索結果。検索クリア・新規検索で入れ替わる。 */
  searchResults: Place[];
  /** 共有URLの q（表示用場所名）。選択場所が無い間も保持する。 */
  placeName: string | null;
  /** PNG書き出し中の進行表示。null以外はシート操作・ズーム同期を止める。 */
  exporting: string | null;
  setExporting: (exporting: string | null) => void;
  setPhotoSource: (source: PhotoSource) => void;
  setPhotoTransform: (transform: TransformId) => void;
  setPhotoStrength: (strength: number) => void;
  setTheme: (theme: Theme) => void;
  /** 色変更でテーマ名は「カスタム」になる（プリセット名を偽らない）。 */
  updateThemeColor: (category: Category, color: string) => void;
  toggleCategoryVisible: (category: Category) => void;
  setBoundaryVisible: (visible: boolean) => void;
  toggleMode: () => void;
  setView: (center: LngLat, zoom: number) => void;
  setOrientation: (bearing: number, pitch: number) => void;
  /** 指定した項目だけ変えて地図を動かす要求を出す。状態も同時に更新する。 */
  requestMove: (
    move: Partial<Pick<PendingMove, "center" | "zoom" | "bearing" | "pitch">>,
  ) => void;
  /** 同じタブを再指定すると閉じる（トグル）。null で明示的に閉じる。 */
  toggleActiveTab: (tab: Tab | null) => void;
  /** 場所を選択して詳細シートを開く（内部モードは map）。 */
  openPlace: (place: Place) => void;
  setSelectedPlace: (place: Place | null) => void;
  setSearchResults: (places: Place[]) => void;
  setMode: (mode: Mode) => void;
  /** 選択場所でアートを作る: mode/中心/シートを原子的に切り替える。 */
  makeArtAtSelectedPlace: () => void;
}

// 皇居フォールバック（現在地が取れない場合の初期表示）
export const IMPERIAL_PALACE: LngLat = [139.7528, 35.6852];

export const useAppStore = create<AppState>((set) => ({
  mode: "art",
  center: [...IMPERIAL_PALACE],
  zoom: 14,
  bearing: 0,
  pitch: 0,
  pendingMove: null,
  activeTab: null,
  theme: cloneTheme(DEFAULT_THEME),
  boundaryVisible: false,
  photo: { ...DEFAULT_PHOTO },
  selectedPlace: null,
  searchResults: [],
  placeName: null,
  exporting: null,
  setExporting: (exporting) => set({ exporting }),
  setPhotoSource: (source) => set((s) => ({ photo: { ...s.photo, source } })),
  setPhotoTransform: (transform) =>
    set((s) => ({ photo: { ...s.photo, transform } })),
  setPhotoStrength: (strength) =>
    set((s) => ({ photo: { ...s.photo, strength: clampStrength(strength) } })),
  setTheme: (theme) => set({ theme: cloneTheme(theme) }),
  updateThemeColor: (category, color) =>
    set((s) => ({
      theme: {
        name: "カスタム",
        colors: { ...s.theme.colors, [category]: color },
        visible: { ...s.theme.visible },
      },
    })),
  toggleCategoryVisible: (category) =>
    set((s) => ({
      theme: {
        ...s.theme,
        visible: { ...s.theme.visible, [category]: !s.theme.visible[category] },
      },
    })),
  setBoundaryVisible: (boundaryVisible) => set({ boundaryVisible }),
  toggleMode: () => set((s) => ({ mode: s.mode === "art" ? "map" : "art" })),
  setView: (center, zoom) => set({ center, zoom }),
  setOrientation: (bearing, pitch) => set({ bearing, pitch }),
  requestMove: (move) =>
    set((s) => {
      const next = {
        center: move.center ?? s.center,
        zoom: move.zoom ?? s.zoom,
        bearing: move.bearing ?? s.bearing,
        pitch: move.pitch ?? s.pitch,
      };
      return {
        ...next,
        pendingMove: { ...next, seq: (s.pendingMove?.seq ?? 0) + 1 },
      };
    }),
  toggleActiveTab: (tab) =>
    set((s) =>
      s.exporting !== null
        ? s
        : { activeTab: s.activeTab === tab ? null : tab },
    ),
  openPlace: (place) =>
    set({
      selectedPlace: place,
      placeName: place.name,
      activeTab: "place",
      mode: "map",
    }),
  setSelectedPlace: (selectedPlace) => set({ selectedPlace }),
  setSearchResults: (searchResults) => set({ searchResults }),
  setMode: (mode) => set({ mode }),
  makeArtAtSelectedPlace: () =>
    set((s) =>
      s.selectedPlace ? { mode: "art" as Mode, activeTab: "art" as Tab } : s,
    ),
}));
