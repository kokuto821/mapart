import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { setupServer } from "msw/node";
import { createElement } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { ALLOWED_DESTINATIONS } from "../src/app/destinations";
import { useAppStore } from "../src/app/store";
import { parseUrlState, serializeUrlState } from "../src/app/url";
import { Attribution } from "../src/components/Attribution";
import { Footer } from "../src/components/Footer";
import { SearchBar } from "../src/components/SearchBar";
import { attributionLines } from "../src/export/poster";
import { openPoiHandlers } from "./mocks/openpoi";

// AEL不変条件の verified_by アンカー。関数名は .ael/system.k と一致させる。

export function attributionAlwaysVisible() {
  it("表示するとき、出典へのiアイコンが常時見えてタップで文言に到達できる", () => {
    render(createElement(Attribution));
    const btn = screen.getByRole("button", { name: "出典を表示" });
    expect(btn).toBeInTheDocument();
    fireEvent.click(btn);
    expect(
      screen.getByText(/© OpenStreetMap contributors \/ OpenFreeMap/),
    ).toBeInTheDocument();
  });

  it("PNG書き出すとき、出典が画像へ焼き込まれる行として含まれる", () => {
    for (const source of ["none", "satellite", "aerial"] as const) {
      expect(attributionLines(source, "none").join(" ")).toContain(
        "© OpenStreetMap contributors / OpenFreeMap",
      );
    }
    expect(attributionLines("satellite", "none").join(" ")).toContain(
      "EOxCloudless",
    );
  });
}

export function noOwnServerDestinations() {
  it("外部送信先は許可リストの4系統のみ", () => {
    expect([...ALLOWED_DESTINATIONS]).toEqual([
      "https://tiles.openfreemap.org",
      "https://tiles.maps.eox.at",
      "https://cyberjapandata.gsi.go.jp",
      "https://api.openpoiapi.com",
    ]);
    for (const dest of ALLOWED_DESTINATIONS) {
      expect(dest.startsWith("https://")).toBe(true);
    }
  });

  it("src内の外部URLが許可リスト外を指すとき、検出される", () => {
    const allowedHosts = new Set(
      ALLOWED_DESTINATIONS.map((d) => new URL(d).host),
    );
    // 出典文言中のリンク表記のみ許可（通信先ではない）
    allowedHosts.add("cloudless.eox.at");
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(e.name)) files.push(p);
      }
    };
    walk("src");
    const offenders: string[] = [];
    for (const f of files) {
      const text = readFileSync(f, "utf8");
      for (const m of text.matchAll(/https:\/\/([a-z0-9.-]+)/gi)) {
        if (m[1] && !allowedHosts.has(m[1])) offenders.push(`${f}: ${m[1]}`);
      }
    }
    expect(offenders).toEqual([]);
  });
}

export function modeSwitchCarriesState() {
  it("モード切替で中心とズームが保たれる", () => {
    const place = {
      name: "皇居",
      category: "park",
      address: "",
      prefecture: "東京都",
      city: "千代田区",
      lat: 35.68,
      lng: 139.75,
      website: "",
      licenses: [],
      attributions: [],
      source: "test",
    };
    useAppStore.setState({
      mode: "art",
      center: [139.75, 35.68],
      zoom: 14,
      selectedPlace: place,
    });
    useAppStore.getState().toggleMode();
    const s = useAppStore.getState();
    expect(s.mode).toBe("map");
    expect(s.center).toEqual([139.75, 35.68]);
    expect(s.zoom).toBe(14);
    expect(s.selectedPlace).toEqual(place);
  });
}

export function partialFailureIsolation() {
  it("検索API失敗時も地図とアートが止まらない", async () => {
    const server = setupServer(...openPoiHandlers);
    server.listen();
    try {
      render(
        createElement(
          "div",
          null,
          createElement(SearchBar),
          createElement(Footer),
        ),
      );
      fireEvent.change(screen.getByLabelText("場所を検索"), {
        target: { value: "__429__" },
      });
      expect(await screen.findByRole("alert")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "再試行" })).toBeEnabled();
      // アート導線（中央丸ボタン）とレイヤーは生きている
      expect(
        screen.getByRole("button", { name: "アートの詳細を開く" }),
      ).toBeEnabled();
      expect(screen.getByRole("button", { name: "レイヤー" })).toBeEnabled();
    } finally {
      server.close();
    }
  });
}

export function sharedUrlRestoresState() {
  it("共有URLで中心・ズーム・モード・テーマ・写真が復元される", () => {
    const theme = {
      name: "カスタム",
      colors: {
        background: "#101010",
        water: "#202020",
        green: "#303030",
        road: "#404040",
        building: "#505050",
        rail: "#606060",
        label: "#707070",
      },
      visible: {
        background: true,
        water: true,
        green: true,
        road: true,
        building: true,
        rail: false,
        label: false,
      },
    };
    const parsed = parseUrlState(
      serializeUrlState({
        mode: "map",
        center: [139.75, 35.68],
        zoom: 12,
        theme,
        photo: { source: "satellite", transform: "exg", strength: 0.8 },
      }),
    );
    expect(parsed.mode).toBe("map");
    expect(parsed.center).toEqual([139.75, 35.68]);
    expect(parsed.zoom).toBe(12);
    expect(parsed.theme.colors).toEqual(theme.colors);
    expect(parsed.theme.visible).toEqual(theme.visible);
    expect(parsed.photo).toEqual({
      source: "satellite",
      transform: "exg",
      strength: 0.8,
    });
  });
}

describe("AEL invariants", () => {
  beforeEach(() => {
    useAppStore.setState({
      mode: "art",
      center: [139.7528, 35.6852],
      zoom: 14,
      activeTab: null,
    });
  });
  attributionAlwaysVisible();
  noOwnServerDestinations();
  modeSwitchCarriesState();
  partialFailureIsolation();
  sharedUrlRestoresState();
});
