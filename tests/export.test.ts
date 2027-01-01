import { describe, expect, it } from "vitest";
import {
  attributionLines,
  captionText,
  isBlankPixels,
  POSTER_PRESETS,
  posterFilename,
  presetSize,
  zoomCorrection,
} from "../src/export/poster";

describe("PNGポスター核［正常系］", () => {
  it("プリセットを選ぶとき、長辺2048pxの寸法になる", () => {
    expect(presetSize("square")).toEqual({ width: 2048, height: 2048 });
    expect(presetSize("portrait")).toEqual({ width: 1536, height: 2048 });
    expect(presetSize("landscape")).toEqual({ width: 2048, height: 1152 });
    expect(POSTER_PRESETS.map((p) => p.id)).toEqual([
      "square",
      "portrait",
      "landscape",
    ]);
  });

  it("画面より大きい寸法で書き出すとき、構図保持のためズームが上がる", () => {
    // 390x844 の画面を 1536x2048 へ: 全体が収まる倍率 min(3.94, 2.43)=2.43
    const z = zoomCorrection(
      { width: 390, height: 844 },
      presetSize("portrait"),
    );
    expect(z).toBeCloseTo(Math.log2(2048 / 844), 5);
  });

  it("場所名とテーマ名があるとき、ファイル名が mapart_<場所>_<テーマ>.png になる", () => {
    expect(posterFilename("真鶴半島", "北欧")).toBe("mapart_真鶴半島_北欧.png");
  });

  it("キャプションを作るとき、場所名と座標が入る", () => {
    expect(captionText("皇居", [139.7528, 35.6852])).toContain("皇居");
    expect(captionText("皇居", [139.7528, 35.6852])).toContain("35.68520");
    expect(captionText(null, [139.7528, 35.6852])).toContain("139.75280");
  });

  it("出典行を作るとき、地図と写真ソースの出典が入る", () => {
    const lines = attributionLines("satellite", "exg");
    expect(lines.join(" ")).toContain("OpenStreetMap");
    expect(lines.join(" ")).toContain("EOxCloudless");
    expect(lines.join(" ")).toContain("Awesome Spectral Indices");
    expect(attributionLines("none", "none").join(" ")).not.toContain("EOx");
    expect(attributionLines("aerial", "mono").join(" ")).toContain(
      "国土地理院",
    );
  });
});

describe("PNGポスター核［異常系］", () => {
  it("場所名にファイル名不可文字があるとき、除去される", () => {
    expect(posterFilename("a/b:c*d", "北欧")).toBe("mapart_abcd_北欧.png");
    expect(posterFilename(null, "北欧")).toBe("mapart_地図_北欧.png");
    expect(posterFilename("", "")).toBe("mapart_地図_テーマ.png");
  });

  it("真っ白なピクセルのとき、空白と判定される", () => {
    const white = new Uint8ClampedArray(4 * 100).fill(255);
    expect(isBlankPixels(white)).toBe(true);
    const varied = new Uint8ClampedArray(4 * 100);
    for (let i = 0; i < varied.length; i++) varied[i] = i % 251;
    expect(isBlankPixels(varied)).toBe(false);
    expect(isBlankPixels(new Uint8ClampedArray(0))).toBe(true);
  });

  it("画面寸法が不正なとき、ズーム補正は0になる", () => {
    expect(zoomCorrection({ width: 0, height: 0 }, presetSize("square"))).toBe(
      0,
    );
  });
});
