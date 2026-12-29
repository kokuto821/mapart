import { expect, test } from "@playwright/test";

test("開くと検索バーとフッターと出典が見える", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByLabel("場所を検索")).toBeVisible();
  await expect(page.getByLabel("レイヤー")).toBeVisible();
  await expect(page.locator("canvas.maplibregl-canvas")).toBeVisible();
  await expect(page.getByText(/© OpenStreetMap contributors/)).toBeVisible();
});
