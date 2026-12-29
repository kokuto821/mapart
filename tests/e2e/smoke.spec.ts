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
