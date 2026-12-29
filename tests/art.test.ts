import { describe, expect, it } from "vitest";
import {
  applyTheme,
  checkLayerCoverage,
  classifyLayer,
  NON_RECOLORABLE_HIDE,
  type ThemeMapLike,
} from "../src/art/layers";
import {
  CATEGORIES,
  DEFAULT_THEME,
  mutateTheme,
  PRESET_THEMES,
  parseThemeParam,
  serializeTheme,
} from "../src/art/theme";
import libertyLayers from "./fixtures/liberty-layers.json";

describe("プリセットテーマ［正常系］", () => {
  it("プリセットを見るとき、8テーマあり既定は北欧になる", () => {
    expect(PRESET_THEMES).toHaveLength(8);
    expect(DEFAULT_THEME.name).toBe("北欧");
    expect(DEFAULT_THEME.colors).toEqual({
      background: "#f2efe9",
      water: "#a8c8d8",
      green: "#cfe0c3",
      road: "#ffffff",
      building: "#d9d2c4",
      rail: "#8a94a0",
      label: "#3c4652",
    });
  });

  it("全プリセットを見るとき、7色すべて #rrggbb で表示は全てオンになる", () => {
    for (const theme of PRESET_THEMES) {
      for (const cat of CATEGORIES) {
        expect(theme.colors[cat]).toMatch(/^#[0-9a-f]{6}$/);
        expect(theme.visible[cat]).toBe(true);
      }
    }
  });
});

describe("テーマ直列化［正常系］", () => {
  it("テーマを直列化して読み戻すとき、色と表示フラグが一致する", () => {
    const theme = {
      ...DEFAULT_THEME,
      name: "自作",
      colors: { ...DEFAULT_THEME.colors, water: "#123abc" },
      visible: { ...DEFAULT_THEME.visible, label: false, rail: false },
    };
    const parsed = parseThemeParam(serializeTheme(theme));
    expect(parsed?.colors).toEqual(theme.colors);
    expect(parsed?.visible).toEqual(theme.visible);
  });

  it("プリセットを直列化して読み戻すとき、名前も復元される", () => {
    const neon = PRESET_THEMES.find((t) => t.name === "ネオン夜景");
    if (!neon) throw new Error("preset missing");
    expect(parseThemeParam(serializeTheme(neon))?.name).toBe("ネオン夜景");
  });
});

describe("テーマ直列化［異常系］", () => {
  it("色が不正なとき、nullになる", () => {
    expect(
      parseThemeParam("zzzzzz-a8c8d8-cfe0c3-ffffff-d9d2c4-8a94a0-3c4652-7f"),
    ).toBeNull();
  });

  it("要素数が足りないとき、nullになる", () => {
    expect(parseThemeParam("f2efe9-a8c8d8")).toBeNull();
    expect(parseThemeParam("")).toBeNull();
    expect(parseThemeParam(null)).toBeNull();
  });

  it("表示ビットが範囲外のとき、nullになる", () => {
    expect(
      parseThemeParam("f2efe9-a8c8d8-cfe0c3-ffffff-d9d2c4-8a94a0-3c4652-ff"),
    ).toBeNull();
  });
});

describe("変異［正常系］", () => {
  it("変異するとき、子孫候補が6つ生成される", () => {
    const children = mutateTheme(DEFAULT_THEME, 42);
    expect(children).toHaveLength(6);
    for (const child of children) {
      for (const cat of CATEGORIES) {
        expect(child.theme.colors[cat]).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
  });

  it("同じseedで変異するとき、同じ候補が再現される", () => {
    const a = mutateTheme(DEFAULT_THEME, 1234);
    const b = mutateTheme(DEFAULT_THEME, 1234);
    expect(a).toEqual(b);
  });

  it("違うseedで変異するとき、候補が変わる", () => {
    const a = mutateTheme(DEFAULT_THEME, 1);
    const b = mutateTheme(DEFAULT_THEME, 2);
    expect(a.map((c) => c.theme.colors)).not.toEqual(
      b.map((c) => c.theme.colors),
    );
  });
});

describe("レイヤー分類［正常系］", () => {
  it("Liberty 111レイヤーを分類するとき、未分類が0件になる", () => {
    expect(libertyLayers).toHaveLength(111);
    const result = checkLayerCoverage(libertyLayers.map((l) => l.id));
    expect(result.unclassified).toEqual([]);
    expect(result.counts).toEqual({
      background: 7,
      water: 4,
      green: 8,
      road: 49,
      building: 2,
      rail: 12,
      label: 25,
      hide: 4,
    });
  });

  it("鉄道レイヤーを見るとき、roadではなくrailに分類される", () => {
    expect(classifyLayer("road_major_rail")).toBe("rail");
    expect(classifyLayer("bridge_transit_rail_hatching")).toBe("rail");
  });
});

describe("レイヤー分類［異常系］", () => {
  it("未知レイヤーのとき、nullになる", () => {
    expect(classifyLayer("future_unknown_layer")).toBeNull();
  });
});

function fakeMap(layers: { id: string; type: string }[]) {
  const paint: [string, string, unknown][] = [];
  const layout: [string, string, unknown][] = [];
  const map: ThemeMapLike = {
    getStyle: () => ({ layers }),
    setPaintProperty: (id, prop, value) => paint.push([id, prop, value]),
    setLayoutProperty: (id, prop, value) => layout.push([id, prop, value]),
  };
  return { map, paint, layout };
}

describe("テーマ適用［正常系］", () => {
  it("テーマを適用するとき、分類ごとの色がpaintに設定される", () => {
    const { map, paint } = fakeMap([
      { id: "background", type: "background" },
      { id: "water", type: "fill" },
      { id: "road_minor", type: "line" },
      { id: "building", type: "fill" },
      { id: "label_city", type: "symbol" },
    ]);
    applyTheme(map, DEFAULT_THEME);
    expect(paint).toContainEqual(["background", "background-color", "#f2efe9"]);
    expect(paint).toContainEqual(["water", "fill-color", "#a8c8d8"]);
    expect(paint).toContainEqual(["road_minor", "line-color", "#ffffff"]);
    expect(paint).toContainEqual(["building", "fill-color", "#d9d2c4"]);
    expect(paint).toContainEqual(["label_city", "text-color", "#3c4652"]);
    expect(paint).toContainEqual(["label_city", "text-halo-color", "#f2efe9"]);
  });

  it("casingレイヤーのとき、道路色を暗くした派生色になる", () => {
    const { map, paint } = fakeMap([{ id: "road_minor_casing", type: "line" }]);
    applyTheme(map, DEFAULT_THEME);
    const entry = paint.find(([id]) => id === "road_minor_casing");
    expect(entry?.[2]).not.toBe("#ffffff");
    expect(entry?.[2]).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("再配色できない部品のとき、非表示になる", () => {
    const layers = [...NON_RECOLORABLE_HIDE].map((id) => ({
      id,
      type: "symbol",
    }));
    const { map, layout } = fakeMap(layers);
    applyTheme(map, DEFAULT_THEME);
    for (const id of NON_RECOLORABLE_HIDE) {
      expect(layout).toContainEqual([id, "visibility", "none"]);
    }
  });

  it("境界線と陰影ラスタのとき、既定では非表示になる", () => {
    const { map, layout } = fakeMap([
      { id: "natural_earth", type: "raster" },
      { id: "boundary_2", type: "line" },
    ]);
    applyTheme(map, DEFAULT_THEME);
    expect(layout).toContainEqual(["natural_earth", "visibility", "none"]);
    expect(layout).toContainEqual(["boundary_2", "visibility", "none"]);
  });

  it("境界線トグルがオンのとき、境界線だけ表示される", () => {
    const { map, layout } = fakeMap([
      { id: "natural_earth", type: "raster" },
      { id: "boundary_2", type: "line" },
    ]);
    applyTheme(map, DEFAULT_THEME, { boundaryVisible: true });
    expect(layout).toContainEqual(["boundary_2", "visibility", "visible"]);
    expect(layout).toContainEqual(["natural_earth", "visibility", "none"]);
  });

  it("カテゴリ表示がオフのとき、そのレイヤーが非表示になる", () => {
    const theme = {
      ...DEFAULT_THEME,
      visible: { ...DEFAULT_THEME.visible, label: false },
    };
    const { map, layout } = fakeMap([{ id: "label_city", type: "symbol" }]);
    applyTheme(map, theme);
    expect(layout).toContainEqual(["label_city", "visibility", "none"]);
  });
});

describe("テーマ適用［異常系］", () => {
  it("未知レイヤーがあるとき、触らずに未知として報告される", () => {
    const { map, paint, layout } = fakeMap([
      { id: "future_unknown_layer", type: "fill" },
    ]);
    const result = applyTheme(map, DEFAULT_THEME);
    expect(result.unknown).toEqual(["future_unknown_layer"]);
    expect(paint).toEqual([]);
    expect(layout).toEqual([]);
  });

  it("スタイル未読込のとき、何もせず空の結果になる", () => {
    const map: ThemeMapLike = {
      getStyle: () => undefined,
      setPaintProperty: () => {
        throw new Error("should not be called");
      },
      setLayoutProperty: () => {
        throw new Error("should not be called");
      },
    };
    expect(applyTheme(map, DEFAULT_THEME)).toEqual({
      applied: 0,
      hidden: 0,
      unknown: [],
    });
  });
});
