import { beforeEach, describe, expect, it } from "vitest";
import { useAppStore } from "../src/app/store";
import {
  buildPins,
  pinScaleForZoom,
  pinStyleForPlace,
  placeKey,
} from "../src/search/pins";
import type { Place } from "../src/search/search";

function place(overrides: Partial<Place> = {}): Place {
  return {
    name: "テスト店",
    category: "",
    address: "",
    prefecture: "",
    city: "",
    lat: 35.7,
    lng: 139.7,
    website: "",
    licenses: [],
    attributions: [],
    source: "",
    ...overrides,
  };
}

describe("ピン模型［正常系］", () => {
  it("カフェのとき、コーヒーアイコンと茶系の色になる", () => {
    const style = pinStyleForPlace(place({ category: "cafe" }));
    expect(style.icon).toBe("cafe");
    expect(style.color).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("カテゴリが英語でも日本語でも、同じアイコンになる", () => {
    expect(pinStyleForPlace(place({ category: "restaurant" })).icon).toBe(
      pinStyleForPlace(place({ category: "レストラン" })).icon,
    );
    expect(pinStyleForPlace(place({ category: "喫茶店" })).icon).toBe("cafe");
  });

  it("名前から判る業種のとき、カテゴリが空でもそのアイコンになる", () => {
    expect(pinStyleForPlace(place({ name: "池袋ラーメン横丁" })).icon).toBe(
      "ramen",
    );
    expect(pinStyleForPlace(place({ name: "○○駅" })).icon).toBe("station");
  });

  it("検索結果と選択場所のとき、選択ピンが最後（最前面）で選択状態になる", () => {
    const a = place({ name: "A", lat: 35.71 });
    const b = place({ name: "B", lat: 35.72 });
    const pins = buildPins([a, b], a);
    expect(pins).toHaveLength(2);
    expect(pins[pins.length - 1]?.place.name).toBe("A");
    expect(pins[pins.length - 1]?.selected).toBe(true);
    expect(pins[0]?.selected).toBe(false);
  });

  it("選択場所が検索結果に無いとき（履歴・URL復元）、選択ピンだけ追加される", () => {
    const selected = place({ name: "履歴の店" });
    const pins = buildPins([], selected);
    expect(pins).toHaveLength(1);
    expect(pins[0]?.selected).toBe(true);
  });

  it("同じ場所が重複しているとき、ピンは1つになる", () => {
    const a = place({ name: "A" });
    expect(buildPins([a, { ...a }], null)).toHaveLength(1);
    expect(placeKey(a)).toBe(placeKey({ ...a }));
  });
});

describe("ピンサイズ［正常系］", () => {
  it("ズームが上がるほど、ピンの倍率が大きくなる", () => {
    const zooms = [5, 8, 10, 12, 14, 15, 16, 18, 20];
    const scales = zooms.map(pinScaleForZoom);
    for (let i = 1; i < scales.length; i++) {
      expect(scales[i]).toBeGreaterThanOrEqual(scales[i - 1] ?? 0);
    }
    expect(pinScaleForZoom(11)).toBeLessThan(pinScaleForZoom(15));
    expect(pinScaleForZoom(15)).toBeLessThan(pinScaleForZoom(18));
  });

  it("通常ズーム（15）のとき、倍率は等倍になる", () => {
    expect(pinScaleForZoom(15)).toBe(1);
  });
});

describe("ピンサイズ［異常系］", () => {
  it("極端に引いた／寄ったとき、倍率は下限・上限で止まる", () => {
    expect(pinScaleForZoom(0)).toBe(pinScaleForZoom(8));
    expect(pinScaleForZoom(8)).toBeGreaterThanOrEqual(0.5);
    expect(pinScaleForZoom(22)).toBe(pinScaleForZoom(18));
    expect(pinScaleForZoom(18)).toBeLessThanOrEqual(1.2);
  });

  it("ズームが壊れているとき、等倍になる", () => {
    expect(pinScaleForZoom(Number.NaN)).toBe(1);
  });
});

describe("ピン模型［異常系］", () => {
  it("未知のカテゴリのとき、既定のピンになる", () => {
    const style = pinStyleForPlace(place({ category: "unknown-xyz" }));
    expect(style.icon).toBe("default");
    expect(style.color).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("座標が壊れているとき、そのピンは出ない", () => {
    const bad = place({ name: "壊れた店", lat: Number.NaN });
    const bad2 = place({ name: "範囲外", lat: 999 });
    expect(buildPins([bad, bad2], bad)).toEqual([]);
  });

  it("結果も選択も無いとき、ピンは空になる", () => {
    expect(buildPins([], null)).toEqual([]);
  });
});

describe("検索結果ストア［正常系］", () => {
  beforeEach(() => {
    useAppStore.setState({ searchResults: [] });
  });

  it("検索結果を設定したとき、ピン用に保持される", () => {
    const a = place({ name: "A" });
    useAppStore.getState().setSearchResults([a]);
    expect(useAppStore.getState().searchResults).toEqual([a]);
  });

  it("検索をクリアしたとき、結果が空になる", () => {
    useAppStore.getState().setSearchResults([place()]);
    useAppStore.getState().setSearchResults([]);
    expect(useAppStore.getState().searchResults).toEqual([]);
  });
});
