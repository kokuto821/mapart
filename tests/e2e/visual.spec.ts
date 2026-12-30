import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";

/**
 * 視覚回帰: OpenFreeMap の実応答フィクスチャ（皇居 z14、800x600）を
 * route interception で再生し、テーマ適用後の地図 canvas を比較する。
 * 撮影ゲートは idle 相当（style/tile 読込完了）+ rAF×2。
 * 許容差分比は MAX_DIFF_PIXEL_RATIO のコメントを参照。
 * フィクスチャ再記録は意図したスタイル更新時のみ（spikes/visual 参照）。
 */

/**
 * ローカル（Ubuntu 24.04 / Noto Sans CJK）と CI（ubuntu-latest / IPA Gothic 等）の
 * CJK ローカルフォントおよび FreeType / SwiftShader 描画差を吸収するための許容差分比。
 *
 * - CI run 52707252744 実測（800x600 = 480,000 px）:
 *   - 北欧: 4,685 px（0.98%、Playwright 表示 0.01）
 *   - ネオン夜景: 6,275 px（1.31%、Playwright 表示 0.02）
 * - 回帰検出の担保:
 *   皇居 z14 における主要カテゴリ面積は green 4.3%+ / water 8.6%+ / road 13.5%+ /
 *   building 25%+ / background 27%+ であり、テーマ全体の崩れ（>50%）はもちろん
 *   主要カテゴリの配色・表示回帰も 0.025（2.5% = 12,000 px）で確実に検出できる。
 */
const MAX_DIFF_PIXEL_RATIO = 0.025;

const fixtureDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "../fixtures/openfreemap",
);
const manifest = JSON.parse(
  readFileSync(join(fixtureDir, "manifest.json"), "utf8"),
) as { url: string; file: string; contentType: string }[];
const byUrl = new Map(manifest.map((entry) => [entry.url, entry]));

async function replayFixtures(page: Page): Promise<string[]> {
  const misses: string[] = [];
  await page.route("https://tiles.openfreemap.org/**", async (route) => {
    const url = route.request().url();
    const entry = byUrl.get(url);
    if (!entry) {
      misses.push(url);
      await route.fulfill({ status: 404, body: "" });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: entry.contentType,
      body: readFileSync(join(fixtureDir, entry.file)),
    });
  });
  return misses;
}

/** 白紙キャンバスでベースラインが通ってしまう事故を防ぐガード。 */
async function expectCanvasPainted(page: Page) {
  const distinct = await page.evaluate(() => {
    const source = document.querySelector<HTMLCanvasElement>(
      "canvas.maplibregl-canvas",
    );
    if (!source) return 0;
    const probe = document.createElement("canvas");
    probe.width = 80;
    probe.height = 60;
    const ctx = probe.getContext("2d");
    if (!ctx) return 0;
    ctx.drawImage(source, 0, 0, probe.width, probe.height);
    const data = ctx.getImageData(0, 0, probe.width, probe.height).data;
    const colors = new Set<string>();
    for (let i = 0; i < data.length; i += 16) {
      colors.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
    }
    return colors.size;
  });
  expect(distinct).toBeGreaterThan(20);
}

/** UIのフォント差でCIが揺れないよう、地図以外を隠してから撮る。 */
async function hideUi(page: Page) {
  await page.evaluate(() => {
    const canvas = document.querySelector("canvas.maplibregl-canvas");
    for (const el of document.querySelectorAll("main > *")) {
      if (!el.contains(canvas)) (el as HTMLElement).style.display = "none";
    }
  });
}

async function waitForMapIdle(page: Page) {
  await page.waitForFunction(
    () => {
      const map = (
        window as unknown as {
          __mapartMap?: {
            loaded(): boolean;
            areTilesLoaded(): boolean;
            isStyleLoaded(): boolean;
          };
        }
      ).__mapartMap;
      return Boolean(
        map?.loaded() && map.areTilesLoaded() && map.isStyleLoaded(),
      );
    },
    undefined,
    { timeout: 30_000 },
  );
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
}

test.use({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 });

test("皇居z14で北欧テーマのとき、地図描画がベースラインと一致する", async ({
  page,
}) => {
  const misses = await replayFixtures(page);
  await page.goto("/?v=1&m=art&c=35.68520,139.75280&z=14.00");
  await waitForMapIdle(page);
  expect(misses).toEqual([]);
  await expectCanvasPainted(page);
  await hideUi(page);
  await expect(page.locator("canvas.maplibregl-canvas")).toHaveScreenshot(
    "hokuou-imperial.png",
    { maxDiffPixelRatio: MAX_DIFF_PIXEL_RATIO, animations: "disabled" },
  );
});

test("皇居z14でネオン夜景テーマのとき、地図描画がベースラインと一致する", async ({
  page,
}) => {
  const misses = await replayFixtures(page);
  const neon = "0b1026-123a6d-0f3d33-ff2e88-232a52-00e5ff-cfe8ff-7f";
  await page.goto(`/?v=1&m=art&c=35.68520,139.75280&z=14.00&t=${neon}`);
  await waitForMapIdle(page);
  expect(misses).toEqual([]);
  await expectCanvasPainted(page);
  await hideUi(page);
  await expect(page.locator("canvas.maplibregl-canvas")).toHaveScreenshot(
    "neon-imperial.png",
    { maxDiffPixelRatio: MAX_DIFF_PIXEL_RATIO, animations: "disabled" },
  );
});
