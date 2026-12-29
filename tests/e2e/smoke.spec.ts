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

test("シート開放中に別タブをタップするとき、閉じずに内容が切り替わる", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "レイヤー" }).click();
  await expect(page.getByRole("heading", { name: "ベース" })).toBeVisible();
  await page.getByRole("button", { name: "設定" }).click();
  await expect(page.getByText(/出典・About/)).toBeVisible();
  await page.getByRole("button", { name: "アートの詳細を開く" }).click();
  await expect(page.getByRole("heading", { name: "テーマ" })).toBeVisible();
});
