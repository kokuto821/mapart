import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAppStore } from "../src/app/store";
import {
  applyInitialUrlState,
  parseUrlState,
  requestInitialGeolocation,
  serializeUrlState,
  startUrlSync,
} from "../src/app/url";

beforeEach(() => {
  localStorage.clear();
  useAppStore.setState({
    mode: "art",
    center: [139.7528, 35.6852],
    zoom: 14,
    selectedPlace: null,
  });
});

describe("初期状態［正常系］", () => {
  it("共有URLがあるとき、URLの中心が前回状態より優先される", () => {
    localStorage.setItem(
      "mapart:last-state",
      JSON.stringify({ mode: "map", center: [139.0, 35.0], zoom: 10 }),
    );
    const initial = applyInitialUrlState(
      "?v=1&m=art&c=35.15581,139.13933&z=13.00&q=%E7%9C%9F%E9%B6%B4%E6%B8%AF%E9%A3%9F%E5%A0%82",
    );
    expect(initial.center).toEqual([139.13933, 35.15581]);
    expect(initial.placeName).toBe("真鶴港食堂");
    expect(initial.needsGeolocation).toBe(false);
  });

  it("共有URLが無く前回状態があるとき、前回状態が復元される", () => {
    localStorage.setItem(
      "mapart:last-state",
      JSON.stringify({ mode: "map", center: [139.0, 35.0], zoom: 10 }),
    );
    const initial = applyInitialUrlState("");
    expect(initial.center).toEqual([139.0, 35.0]);
    expect(initial.mode).toBe("map");
    expect(initial.needsGeolocation).toBe(false);
  });

  it("初回で保存も無いとき、現在地を聞く対象になる", () => {
    const initial = applyInitialUrlState("");
    expect(initial.center).toEqual([139.7528, 35.6852]);
    expect(initial.needsGeolocation).toBe(true);
  });

  it("選択場所名があるとき、URLにqが入って往復する", () => {
    const qs = serializeUrlState({
      mode: "art",
      center: [139.13933, 35.15581],
      zoom: 15,
      placeName: "真鶴港食堂",
    });
    expect(parseUrlState(qs).placeName).toBe("真鶴港食堂");
  });

  it("状態が変わるとき、前回状態として保存される", () => {
    const stop = startUrlSync();
    useAppStore.setState({ center: [139.1, 35.1], zoom: 12 });
    stop();
    expect(localStorage.getItem("mapart:last-state")).toContain("139.1");
  });
});

describe("初期状態［異常系］", () => {
  it("現在地を一度聞いたあとは、自動で再要求しない", () => {
    const getCurrentPosition = vi.fn(
      (_ok: PositionCallback, err?: PositionErrorCallback) =>
        err?.({ code: 1 } as GeolocationPositionError),
    );
    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition },
      configurable: true,
    });
    requestInitialGeolocation();
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().center).toEqual([139.7528, 35.6852]);
    expect(applyInitialUrlState("").needsGeolocation).toBe(false);
  });

  it("現在地が許可されるとき、その中心へ移動する", () => {
    const getCurrentPosition = vi.fn((ok: PositionCallback) =>
      ok({
        coords: { longitude: 139.7, latitude: 35.6 },
      } as GeolocationPosition),
    );
    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition },
      configurable: true,
    });
    requestInitialGeolocation();
    expect(useAppStore.getState().center).toEqual([139.7, 35.6]);
  });

  it("前回状態が壊れているとき、皇居フォールバックになる", () => {
    localStorage.setItem("mapart:last-state", "{broken");
    const initial = applyInitialUrlState("");
    expect(initial.center).toEqual([139.7528, 35.6852]);
  });
});
