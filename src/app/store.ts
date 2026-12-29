import { create } from "zustand";

export type Mode = "art" | "map";
export type Tab = "layers" | "art" | "settings";
/** [経度, 緯度] の順（MapLibre準拠）。URLの c は緯度,経度で逆順なので注意。 */
export type LngLat = [lng: number, lat: number];

export interface AppState {
  mode: Mode;
  center: LngLat;
  zoom: number;
  activeTab: Tab | null;
  toggleMode: () => void;
  setView: (center: LngLat, zoom: number) => void;
  /** 同じタブを再指定すると閉じる（トグル）。null で明示的に閉じる。 */
  toggleActiveTab: (tab: Tab | null) => void;
}

// 皇居フォールバック（現在地が取れない場合の初期表示）
export const IMPERIAL_PALACE: LngLat = [139.7528, 35.6852];

export const useAppStore = create<AppState>((set) => ({
  mode: "art",
  center: [...IMPERIAL_PALACE],
  zoom: 14,
  activeTab: null,
  toggleMode: () => set((s) => ({ mode: s.mode === "art" ? "map" : "art" })),
  setView: (center, zoom) => set({ center, zoom }),
  toggleActiveTab: (tab) =>
    set((s) => ({ activeTab: s.activeTab === tab ? null : tab })),
}));
