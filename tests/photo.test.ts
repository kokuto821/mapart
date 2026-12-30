import { describe, expect, it } from "vitest";
import {
  clampStrength,
  DEFAULT_PHOTO,
  effectivePhotoSource,
  indexValue,
  isPhotoSource,
  isTransformId,
  PHOTO_SOURCES,
  type PhotoSource,
  type PhotoState,
  TRANSFORMS,
  type TransformId,
} from "../src/photo/photo";

describe("写真ソース定義［正常系］", () => {
  it("写真ソース一覧を参照するとき、衛星と航空写真の2件が仕様どおりに定義される", () => {
    expect(PHOTO_SOURCES).toHaveLength(2);
    expect(PHOTO_SOURCES.find((s) => s.id === "satellite")).toEqual({
      id: "satellite",
      label: "衛星",
      tileUrlPattern:
        "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg",
      minZoom: 0,
      maxZoom: 14,
      attribution:
        "EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016) CC BY 4.0",
    });
    expect(PHOTO_SOURCES.find((s) => s.id === "aerial")).toEqual({
      id: "aerial",
      label: "航空写真",
      tileUrlPattern:
        "https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg",
      minZoom: 14,
      maxZoom: 18,
      attribution: "出典：国土地理院（地理院タイル）",
    });
  });

  it("既定の写真状態を参照するとき、なし・無変換・強さ1になる", () => {
    const state: PhotoState = DEFAULT_PHOTO;
    expect(state).toEqual({
      source: "none",
      transform: "none",
      strength: 1,
    });
  });
});

describe("色変換定義［正常系］", () => {
  it("全変換一覧を参照するとき、8種がmode 0..7の連番と日本語ラベルで揃う", () => {
    expect(TRANSFORMS).toEqual([
      { id: "none", label: "無変換", mode: 0 },
      { id: "infrared", label: "赤外線風", mode: 1 },
      { id: "posterize", label: "版画", mode: 2 },
      { id: "hue", label: "色相回転", mode: 3 },
      { id: "mono", label: "モノクロ", mode: 4 },
      { id: "exg", label: "ExG", mode: 5 },
      { id: "ngrdi", label: "NGRDI", mode: 6 },
      { id: "rgbvi", label: "RGBVI", mode: 7 },
    ]);
  });
});

describe("型ガード［正常系］", () => {
  it("有効な写真ソース文字列を渡すとき、isPhotoSource は true になる", () => {
    const valid: PhotoSource[] = ["none", "satellite", "aerial"];
    for (const v of valid) {
      expect(isPhotoSource(v)).toBe(true);
    }
  });

  it("有効な変換ID文字列を渡すとき、isTransformId は true になる", () => {
    const valid: TransformId[] = [
      "none",
      "infrared",
      "posterize",
      "hue",
      "mono",
      "exg",
      "ngrdi",
      "rgbvi",
    ];
    for (const v of valid) {
      expect(isTransformId(v)).toBe(true);
    }
  });
});

describe("型ガード［異常系］", () => {
  it("不正な値を渡すとき、isPhotoSource は false になる", () => {
    for (const v of [
      "",
      "sat",
      "aer",
      "Satellite",
      "unknown",
      null,
      undefined,
      0,
      1,
      true,
      {},
      [],
    ]) {
      expect(isPhotoSource(v)).toBe(false);
    }
  });

  it("不正な値を渡すとき、isTransformId は false になる", () => {
    for (const v of [
      "",
      "EXG",
      "ndvi",
      "unknown",
      null,
      undefined,
      0,
      7,
      false,
      {},
      [],
    ]) {
      expect(isTransformId(v)).toBe(false);
    }
  });
});

describe("強さ丸め［正常系］", () => {
  it("0から1の範囲内の値を渡すとき、そのまま返る", () => {
    expect(clampStrength(0)).toBe(0);
    expect(clampStrength(0.25)).toBe(0.25);
    expect(clampStrength(0.5)).toBe(0.5);
    expect(clampStrength(1)).toBe(1);
  });
});

describe("強さ丸め［異常系］", () => {
  it("0未満または-0を渡すとき、+0になる", () => {
    expect(Object.is(clampStrength(-0.01), 0)).toBe(true);
    expect(Object.is(clampStrength(-10), 0)).toBe(true);
    expect(Object.is(clampStrength(Number.NEGATIVE_INFINITY), 0)).toBe(true);
    expect(Object.is(clampStrength(-0), 0)).toBe(true);
  });

  it("1を超える値を渡すとき、1になる", () => {
    expect(clampStrength(1.01)).toBe(1);
    expect(clampStrength(100)).toBe(1);
    expect(clampStrength(Number.POSITIVE_INFINITY)).toBe(1);
  });

  it("NaNを渡すとき、既定の1になる", () => {
    expect(clampStrength(Number.NaN)).toBe(1);
  });
});

describe("植生指数計算［正常系］", () => {
  it("exgを計算するとき、2g-r-bの値になる", () => {
    expect(indexValue("exg", 0, 1, 0)).toBe(2);
    expect(indexValue("exg", 1, 0, 1)).toBe(-2);
    expect(indexValue("exg", 0.5, 0.5, 0.5)).toBeCloseTo(0);
    expect(indexValue("exg", 0.2, 0.8, 0.3)).toBeCloseTo(1.1);
  });

  it("ngrdiを計算するとき、(g-r)/(g+r)の値になる", () => {
    expect(indexValue("ngrdi", 0, 1, 0)).toBe(1);
    expect(indexValue("ngrdi", 1, 0, 0)).toBe(-1);
    expect(indexValue("ngrdi", 0.4, 0.4, 0.9)).toBeCloseTo(0);
    expect(indexValue("ngrdi", 0.2, 0.6, 0.1)).toBeCloseTo(0.5);
  });

  it("rgbviを計算するとき、(g*g-r*b)/(g*g+r*b)の値になる", () => {
    expect(indexValue("rgbvi", 0, 1, 0)).toBe(1);
    expect(indexValue("rgbvi", 1, 0, 1)).toBe(-1);
    expect(indexValue("rgbvi", 0.5, 0.5, 0.5)).toBeCloseTo(0);
    expect(indexValue("rgbvi", 0.2, 0.6, 0.5)).toBeCloseTo(
      (0.36 - 0.1) / (0.36 + 0.1),
    );
  });
});

describe("植生指数計算［異常系］", () => {
  it("ngrdiの分母g+rが0になるとき、0になる", () => {
    expect(indexValue("ngrdi", 0, 0, 0)).toBe(0);
    expect(indexValue("ngrdi", 0, 0, 1)).toBe(0);
    expect(indexValue("ngrdi", -0.5, 0.5, 0)).toBe(0);
  });

  it("rgbviの分母g*g+r*bが0になるとき、0になる", () => {
    expect(indexValue("rgbvi", 0, 0, 0)).toBe(0);
    expect(indexValue("rgbvi", 1, 0, 0)).toBe(0);
    expect(indexValue("rgbvi", 0, 0, 1)).toBe(0);
  });

  it("exgにすべて0を渡すとき、0になる", () => {
    expect(indexValue("exg", 0, 0, 0)).toBe(0);
  });
});

describe("有効写真ソース解決［正常系］", () => {
  it("sourceがnoneのとき、どのズームでもnoneのままバッジなしになる", () => {
    expect(effectivePhotoSource("none", 0)).toEqual({
      source: "none",
      badge: null,
    });
    expect(effectivePhotoSource("none", 14)).toEqual({
      source: "none",
      badge: null,
    });
    expect(effectivePhotoSource("none", 18)).toEqual({
      source: "none",
      badge: null,
    });
  });

  it("satelliteでズームが14以下のとき、satelliteのままバッジなしになる", () => {
    expect(effectivePhotoSource("satellite", 0)).toEqual({
      source: "satellite",
      badge: null,
    });
    expect(effectivePhotoSource("satellite", 13.99)).toEqual({
      source: "satellite",
      badge: null,
    });
    expect(effectivePhotoSource("satellite", 14)).toEqual({
      source: "satellite",
      badge: null,
    });
  });

  it("satelliteでズームが14を超えるとき、satelliteのまま拡大表示バッジになる", () => {
    expect(effectivePhotoSource("satellite", 14.01)).toEqual({
      source: "satellite",
      badge: "衛星（拡大表示）",
    });
    expect(effectivePhotoSource("satellite", 16)).toEqual({
      source: "satellite",
      badge: "衛星（拡大表示）",
    });
    expect(effectivePhotoSource("satellite", 18)).toEqual({
      source: "satellite",
      badge: "衛星（拡大表示）",
    });
  });

  it("aerialでズームが14未満のとき、satelliteへフォールバックし衛星表示中バッジになる", () => {
    expect(effectivePhotoSource("aerial", 0)).toEqual({
      source: "satellite",
      badge: "衛星表示中",
    });
    expect(effectivePhotoSource("aerial", 12)).toEqual({
      source: "satellite",
      badge: "衛星表示中",
    });
    expect(effectivePhotoSource("aerial", 13.99)).toEqual({
      source: "satellite",
      badge: "衛星表示中",
    });
  });

  it("aerialでズームが14以上のとき、aerialのままバッジなしになる", () => {
    expect(effectivePhotoSource("aerial", 14)).toEqual({
      source: "aerial",
      badge: null,
    });
    expect(effectivePhotoSource("aerial", 14.01)).toEqual({
      source: "aerial",
      badge: null,
    });
    expect(effectivePhotoSource("aerial", 18)).toEqual({
      source: "aerial",
      badge: null,
    });
  });
});

describe("有効写真ソース解決［異常系］", () => {
  it("ズームがNaNのとき、元のソースのままバッジなしになる", () => {
    expect(effectivePhotoSource("none", Number.NaN)).toEqual({
      source: "none",
      badge: null,
    });
    expect(effectivePhotoSource("satellite", Number.NaN)).toEqual({
      source: "satellite",
      badge: null,
    });
    expect(effectivePhotoSource("aerial", Number.NaN)).toEqual({
      source: "aerial",
      badge: null,
    });
  });

  it("ズームが負数のとき、aerialはsatelliteへフォールバックし衛星表示中バッジになる", () => {
    expect(effectivePhotoSource("aerial", -1)).toEqual({
      source: "satellite",
      badge: "衛星表示中",
    });
    expect(effectivePhotoSource("satellite", -1)).toEqual({
      source: "satellite",
      badge: null,
    });
  });
});
