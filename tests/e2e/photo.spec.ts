import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";

/** OpenFreeMap 実応答フィクスチャ再生（visual.spec.ts と同じ方式）。 */
const fixtureDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "../fixtures/openfreemap",
);
const manifest = JSON.parse(
  readFileSync(join(fixtureDir, "manifest.json"), "utf8"),
) as { url: string; file: string; contentType: string }[];
const byUrl = new Map(manifest.map((entry) => [entry.url, entry]));

async function replayFixtures(page: Page): Promise<void> {
  await page.route("https://tiles.openfreemap.org/**", async (route) => {
    const entry = byUrl.get(route.request().url());
    if (!entry) {
      await route.fulfill({ status: 404, body: "" });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: entry.contentType,
      body: readFileSync(join(fixtureDir, entry.file)),
    });
  });
}

/**
 * 写真アート E2E: EOX タイルを単色PNGでモックし、
 * 共有URL（p=sat:exg）からの復元・z11描画（スパイク空白現象の再確認）・
 * 変換切替でタイル再取得が起きないことを検証する。
 */

// 256x256 緑PNG（zlibで生成。外部フィクスチャを持たない）
import { deflateSync } from "node:zlib";

function solidPng(r: number, g: number, b: number): Buffer {
  const size = 256;
  const raw = Buffer.alloc(size * (1 + size * 3));
  for (let y = 0; y < size; y++) {
    const row = y * (1 + size * 3);
    raw[row] = 0;
    for (let x = 0; x < size; x++) {
      raw[row + 1 + x * 3] = r;
      raw[row + 2 + x * 3] = g;
      raw[row + 3 + x * 3] = b;
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    let crc = 0xffffffff;
    for (const byte of body)
      crc = (crcTable[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
    return Buffer.concat([len, body, crcBuf]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const GREEN_PNG = solidPng(0, 200, 0);

test("共有URLで衛星ExGを開くとき、z11でも写真レイヤーが描画される", async ({
  page,
}) => {
  await replayFixtures(page);
  let tileRequests = 0;
  await page.route("https://tiles.maps.eox.at/**", async (route) => {
    tileRequests++;
    await route.fulfill({
      status: 200,
      contentType: "image/png",
      headers: { "access-control-allow-origin": "*" },
      body: GREEN_PNG,
    });
  });
  await page.goto("/?v=1&m=art&c=35.68520,139.75280&z=11&p=sat:exg:1");
  await page.waitForFunction(
    () => {
      const map = (
        window as unknown as {
          __mapartMap?: { getLayer(id: string): unknown };
        }
      ).__mapartMap;
      return !!map?.getLayer("photo");
    },
    undefined,
    { timeout: 15000 },
  );
  // テクスチャ読込と描画を待つ
  await page.waitForTimeout(3000);
  expect(tileRequests).toBeGreaterThan(0);

  // ExGランプ色（緑タイル→黄色寄り）が画面に出ていること
  const rampPixels = await page.evaluate(() => {
    const source = document.querySelector<HTMLCanvasElement>(
      "canvas.maplibregl-canvas",
    );
    if (!source) return 0;
    const probe = document.createElement("canvas");
    probe.width = 100;
    probe.height = 100;
    const ctx = probe.getContext("2d");
    if (!ctx) return 0;
    ctx.drawImage(source, 0, 0, probe.width, probe.height);
    const data = ctx.getImageData(0, 0, probe.width, probe.height).data;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      // ramp(1.0) ≒ (0.98, 0.90, 0.25)
      if (r > 200 && g > 180 && b < 120) count++;
    }
    return count;
  });
  expect(rampPixels).toBeGreaterThan(100);

  // 変換切替（uniformのみ）でタイル再取得が起きないこと
  const before = tileRequests;
  await page.getByRole("button", { name: "アートの詳細を開く" }).click();
  await page.getByRole("button", { name: "モノクロ", exact: true }).click();
  await page.waitForTimeout(1500);
  expect(tileRequests).toBe(before);
  // 静止中でも変換が即時反映され、黄色ランプが消えること
  const rampAfter = await page.evaluate(() => {
    const source = document.querySelector<HTMLCanvasElement>(
      "canvas.maplibregl-canvas",
    );
    if (!source) return -1;
    const probe = document.createElement("canvas");
    probe.width = 100;
    probe.height = 100;
    const ctx = probe.getContext("2d");
    if (!ctx) return -1;
    ctx.drawImage(source, 0, 0, probe.width, probe.height);
    const data = ctx.getImageData(0, 0, probe.width, probe.height).data;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (
        (data[i] ?? 0) > 200 &&
        (data[i + 1] ?? 0) > 180 &&
        (data[i + 2] ?? 0) < 120
      )
        count++;
    }
    return count;
  });
  expect(rampAfter).toBeLessThan(100);
});
