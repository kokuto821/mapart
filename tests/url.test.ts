import { describe, expect, it } from "vitest";
import { parseUrlState, serializeUrlState } from "../src/app/url";

describe("URL直列化［正常系］", () => {
  it("状態を直列化して読み戻すとき、中心・ズーム・モードが一致する", () => {
    const state = {
      mode: "map" as const,
      center: [139.7528, 35.6852] as [number, number],
      zoom: 14.5,
    };
    const parsed = parseUrlState(serializeUrlState(state));
    expect(parsed.mode).toBe("map");
    expect(parsed.center[0]).toBeCloseTo(139.7528, 5);
    expect(parsed.center[1]).toBeCloseTo(35.6852, 5);
    expect(parsed.zoom).toBeCloseTo(14.5, 2);
  });

  it("直列化するとき、版 v=1 が含まれる", () => {
    const qs = serializeUrlState({
      mode: "art",
      center: [139.7528, 35.6852],
      zoom: 14,
    });
    expect(new URLSearchParams(qs).get("v")).toBe("1");
  });
});

describe("URL直列化［異常系］", () => {
  it("中心が不正なとき、中心だけ既定値（皇居）になる", () => {
    const parsed = parseUrlState("?v=1&m=map&c=abc&z=12");
    expect(parsed.mode).toBe("map");
    expect(parsed.zoom).toBe(12);
    expect(parsed.center[0]).toBeCloseTo(139.7528, 4);
  });

  it("ズームが範囲外のとき、ズームだけ既定値になる", () => {
    const parsed = parseUrlState("?v=1&m=art&c=35.68,139.75&z=99");
    expect(parsed.zoom).toBe(14);
    expect(parsed.center[1]).toBeCloseTo(35.68, 5);
  });

  it("版が未知のとき、全体が既定値になる", () => {
    const parsed = parseUrlState("?v=99&m=map&c=35.68,139.75&z=12");
    expect(parsed.mode).toBe("art");
    expect(parsed.zoom).toBe(14);
  });

  it("空文字のとき、既定値になる", () => {
    const parsed = parseUrlState("");
    expect(parsed.mode).toBe("art");
    expect(parsed.zoom).toBe(14);
  });
});

describe("URL直列化［異常系・エッジ］", () => {
  it("中心の片側が欠落しているとき、中心だけ既定値になる", () => {
    expect(parseUrlState("?v=1&c=,139.75&z=12").center[1]).toBeCloseTo(
      35.6852,
      4,
    );
    expect(parseUrlState("?v=1&c=35.68,&z=12").center[0]).toBeCloseTo(
      139.7528,
      4,
    );
  });

  it("緯度経度が境界ちょうどのとき、その値になる", () => {
    const p = parseUrlState("?v=1&c=90,180&z=18");
    expect(p.center).toEqual([180, 90]);
    expect(p.zoom).toBe(18);
  });

  it("緯度が境界の直外のとき、中心だけ既定値になる", () => {
    expect(parseUrlState("?v=1&c=90.1,139.75&z=12").center[1]).toBeCloseTo(
      35.6852,
      4,
    );
  });

  it("未知パラメータがあるとき、無視されて他が読める", () => {
    const p = parseUrlState("?v=1&m=map&x=1&z=12");
    expect(p.mode).toBe("map");
    expect(p.zoom).toBe(12);
  });
});

import { DEFAULT_THEME, PRESET_THEMES } from "../src/art/theme";

describe("URLテーマ共有［正常系］", () => {
  it("テーマ込みで直列化して読み戻すとき、テーマが一致する", () => {
    const neon = PRESET_THEMES.find((t) => t.name === "ネオン夜景");
    if (!neon) throw new Error("preset missing");
    const qs = serializeUrlState({
      mode: "art",
      center: [139.7528, 35.6852],
      zoom: 14,
      theme: neon,
    });
    expect(new URLSearchParams(qs).get("t")).toBeTruthy();
    const parsed = parseUrlState(qs);
    expect(parsed.theme.name).toBe("ネオン夜景");
    expect(parsed.theme.colors).toEqual(neon.colors);
  });
});

describe("URLテーマ共有［異常系］", () => {
  it("tが不正なとき、テーマだけ既定（北欧）になり他は読める", () => {
    const parsed = parseUrlState("?v=1&m=map&c=35.68,139.75&z=12&t=broken");
    expect(parsed.theme.name).toBe(DEFAULT_THEME.name);
    expect(parsed.mode).toBe("map");
    expect(parsed.zoom).toBe(12);
  });

  it("tがないとき、テーマは既定になる", () => {
    expect(parseUrlState("?v=1&z=12").theme.name).toBe("北欧");
  });
});
