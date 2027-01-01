import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";

/** PNG書き出しE2E: フィクスチャ再生で実描画から2048pxポスターを作る。 */
test.setTimeout(120_000);

const fixtureDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "../fixtures/openfreemap",
);
const manifest = JSON.parse(
  readFileSync(join(fixtureDir, "manifest.json"), "utf8"),
) as { url: string; file: string; contentType: string }[];
const byUrl = new Map(manifest.map((entry) => [entry.url, entry]));
const anyTile = manifest.find(
  (e) => e.url.endsWith(".pbf") && e.url.includes("/14/"),
);
const anyGlyph = manifest.find((e) => e.url.includes("/fonts/"));

async function replayFixtures(page: Page) {
  await page.route("https://tiles.openfreemap.org/**", async (route) => {
    const url = route.request().url();
    const entry = byUrl.get(url);
    if (entry) {
      await route.fulfill({
        status: 200,
        contentType: entry.contentType,
        body: readFileSync(join(fixtureDir, entry.file)),
      });
      return;
    }
    // 書き出しリサイズで増えるタイルは手持ちタイルで代用する（寸法・非空白の検証用）
    if (url.includes("/planet/") && url.endsWith(".pbf") && anyTile) {
      await route.fulfill({
        status: 200,
        contentType: anyTile.contentType,
        body: readFileSync(join(fixtureDir, anyTile.file)),
      });
      return;
    }
    if (url.includes("/fonts/") && anyGlyph) {
      await route.fulfill({
        status: 200,
        contentType: anyGlyph.contentType,
        body: readFileSync(join(fixtureDir, anyGlyph.file)),
      });
      return;
    }
    await route.fulfill({ status: 404, body: "" });
  });
}

function pngSize(buf: Buffer): { width: number; height: number } {
  // PNG IHDR: width/height は先頭から16/20バイト目
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

async function exportAndCheck(
  page: Page,
  presetLabel: string,
  w: number,
  h: number,
) {
  await page.getByRole("button", { name: "アートの詳細を開く" }).click();
  // シート内スクロールの奥にあるためDOMクリックで押す
  await page
    .getByRole("button", { name: presetLabel })
    .evaluate((el) => (el as HTMLButtonElement).click());
  const downloadPromise = page.waitForEvent("download", { timeout: 60_000 });
  await page
    .getByRole("button", { name: "PNG保存", exact: true })
    .evaluate((el) => (el as HTMLButtonElement).click());
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^mapart_.+_.+\.png$/);
  const path = await download.path();
  if (!path) throw new Error("download path missing");
  const buf = readFileSync(path);
  expect(pngSize(buf)).toEqual({ width: w, height: h });
  expect(buf.length).toBeGreaterThan(20_000); // 真っ白PNGは小さい
  // 書き出し後に地図コンテナ寸法が元へ戻っている
  const restored = await page.evaluate(() => {
    const map = (
      window as unknown as {
        __mapartMap?: { getContainer(): HTMLElement };
      }
    ).__mapartMap;
    const el = map?.getContainer();
    return el ? { w: el.clientWidth, h: el.clientHeight } : null;
  });
  expect(restored).toEqual({ w: 800, h: 600 });
}

test("ベクターテーマで書き出すとき、2048px正方形PNGが保存される", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await replayFixtures(page);
  await page.goto("/?v=1&m=art&c=35.68520,139.75280&z=14");
  await page.waitForTimeout(3000);
  await exportAndCheck(page, "正方形", 2048, 2048);
});

test("衛星写真で書き出すとき、横16:9 PNGが保存される", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await replayFixtures(page);
  // 1x1緑PNG
  const green = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==",
    "base64",
  );
  await page.route("https://tiles.maps.eox.at/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "image/png",
      headers: { "access-control-allow-origin": "*" },
      body: green,
    });
  });
  await page.goto("/?v=1&m=art&c=35.68520,139.75280&z=12&p=sat:exg:1");
  await page.waitForTimeout(4000);
  await exportAndCheck(page, "横16:9", 2048, 1152);
});
