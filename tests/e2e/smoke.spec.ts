import { expect, test } from "@playwright/test";

test("開くとき、検索バーとフッターと出典のiアイコンが見える", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByLabel("場所を検索")).toBeVisible();
  await expect(page.getByLabel("レイヤー")).toBeVisible();
  await expect(page.getByLabel("アートの詳細を開く")).toBeVisible();
  await expect(page.getByLabel("設定")).toBeVisible();
  await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible();
  await expect(page.getByText(/© OpenStreetMap contributors/)).toBeHidden();
  await page.getByRole("button", { name: "出典を表示" }).click();
  await expect(page.getByText(/© OpenStreetMap contributors/)).toBeVisible();
});

test("シートを開くとき、最前面に出てフッターと出典iアイコンを覆い、閉じれば到達できる", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "レイヤー" }).click();
  await expect(page.getByRole("heading", { name: "ベース" })).toBeVisible();
  // シートが最前面: フッター中心と出典iアイコン中心の最前面要素はシート内
  const covered = () =>
    page.evaluate(() => {
      const sheet = document.querySelector("[data-vaul-drawer]");
      const points: [number, number][] = [
        [window.innerWidth / 2, window.innerHeight - 20],
        [window.innerWidth - 24, window.innerHeight - 96],
      ];
      return points.map(([x, y]) => {
        const el = document.elementFromPoint(x, y);
        return !!el && !!sheet && sheet.contains(el);
      });
    });
  await expect.poll(covered).toEqual([true, true]);
  await page.getByRole("button", { name: "閉じる" }).click();
  await expect(page.getByRole("heading", { name: "ベース" })).toBeHidden();
  // 閉じれば出典とタブに到達できる
  await page.getByRole("button", { name: "出典を表示" }).click();
  await expect(page.getByText(/© OpenStreetMap contributors/)).toBeVisible();
  await page.getByRole("button", { name: "設定" }).click();
  await expect(page.getByText(/出典・About/)).toBeVisible();
});
