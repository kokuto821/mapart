import { expect, test } from "@playwright/test";

/**
 * Phase 3 完了確認: 検索→詳細→アートの1本道。
 * OpenPOI は実API形状でモックする（外部依存でE2Eを落とさない）。
 */
test("検索して場所詳細を開き、この場所でアートを作るとき、アートシートが開く", async ({
  page,
}) => {
  await page.route("https://api.openpoiapi.com/v1/suggest**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        count: 1,
        scope: "nationwide",
        suggestions: [
          {
            name: "真鶴港食堂",
            address: "神奈川県足柄下郡真鶴町真鶴1-1",
            prefecture: "神奈川県",
            city: "真鶴町",
            lat: 35.15581,
            lng: 139.13933,
            category: "restaurant",
            business_type: "restaurant",
            source: "overture",
            licenses: ["CDLA-Permissive-2.0"],
            attributions: ["Overture Maps Foundation, overturemaps.org"],
          },
        ],
        vocabulary: [
          {
            type: "place",
            label: "真鶴町",
            query: "真鶴町",
            prefecture: "神奈川県",
            city: "真鶴町",
            center: [139.13933, 35.15581],
            bbox: [139.13, 35.14, 139.15, 35.16],
            count: 19,
          },
        ],
      }),
    }),
  );
  await page.goto("/?v=1&m=art&c=35.68520,139.75280&z=14.00");
  await page.getByLabel("場所を検索").fill("真鶴");
  await page.getByRole("button", { name: /真鶴港食堂 restaurant/ }).click();
  await expect(
    page.getByRole("button", { name: /この場所でアートを作る/ }),
  ).toBeVisible();
  await expect(page.getByText(/Overture Maps Foundation/)).toBeVisible();
  await page.getByRole("button", { name: /この場所でアートを作る/ }).click();
  await expect(page.getByRole("heading", { name: "テーマ" })).toBeVisible();
  await expect(page).toHaveURL(/q=/);
});

test("検索したとき、かわいいピンが出て、タップで場所詳細が開く", async ({
  page,
}) => {
  const place = (name: string, lat: number, lng: number) => ({
    name,
    address: "東京都千代田区1-1",
    prefecture: "東京都",
    city: "千代田区",
    lat,
    lng,
    category: "cafe",
    source: "overture",
    licenses: ["CDLA-Permissive-2.0"],
    attributions: ["Overture Maps Foundation"],
  });
  await page.route("https://api.openpoiapi.com/v1/suggest**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        count: 2,
        suggestions: [
          place("皇居カフェ", 35.6852, 139.7528),
          place("丸の内カフェ", 35.6862, 139.7538),
        ],
        vocabulary: [],
      }),
    }),
  );
  await page.goto("/?v=1&m=art&c=35.68520,139.75280&z=15.00");
  await page.getByLabel("場所を検索").fill("カフェ");
  await expect(page.getByTestId("map-pin")).toHaveCount(2);
  // ピンの三角（しずくの先）は白
  await expect(page.getByTestId("map-pin-tip").first()).toHaveCSS(
    "border-top-color",
    "rgb(255, 255, 255)",
  );
  await page.getByTestId("map-pin").nth(1).click();
  await expect(
    page.getByRole("button", { name: /この場所でアートを作る/ }),
  ).toBeVisible();
  await expect(page.getByTestId("map-pin-selected")).toHaveCount(1);
  await expect(page.getByTestId("map-pin-selected")).toContainText(
    "丸の内カフェ",
  );
});

test("ズームインしたとき、ピンが大きくなる", async ({ page }) => {
  await page.route("https://api.openpoiapi.com/v1/suggest**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        count: 1,
        suggestions: [
          {
            name: "皇居カフェ",
            address: "東京都千代田区1-1",
            prefecture: "東京都",
            city: "千代田区",
            lat: 35.6852,
            lng: 139.7528,
            category: "cafe",
            source: "overture",
            licenses: ["CDLA-Permissive-2.0"],
            attributions: ["Overture Maps Foundation"],
          },
        ],
        vocabulary: [],
      }),
    }),
  );
  await page.goto("/?v=1&m=art&c=35.68520,139.75280&z=11.00");
  await page.getByLabel("場所を検索").fill("カフェ");
  await expect(page.getByTestId("map-pin")).toHaveCount(1);
  const graphic = page.getByTestId("map-pin-graphic").first();
  // 引いた状態では等倍(44px)より小さい（倍率適用はrAF後なのでpollで待つ）
  await expect
    .poll(async () => (await graphic.boundingBox())?.width ?? 99)
    .toBeLessThan(40);
  const before = await graphic.boundingBox();
  expect(before).not.toBeNull();

  const canvas = page.locator("canvas.maplibregl-canvas");
  const box = await canvas.boundingBox();
  await page.mouse.move(
    (box?.x ?? 0) + (box?.width ?? 0) / 2,
    (box?.y ?? 0) + (box?.height ?? 0) / 2,
  );
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, -600);
    await page.waitForTimeout(150);
  }
  await expect
    .poll(async () => (await graphic.boundingBox())?.width ?? 0)
    .toBeGreaterThan((before?.width ?? 0) + 8);
});

test("候補から選ばずキーワード検索するとき、全候補がリストとピンに出る", async ({
  page,
}) => {
  let searchUrl = "";
  await page.route("https://api.openpoiapi.com/v1/suggest**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ count: 0, suggestions: [], vocabulary: [] }),
    }),
  );
  await page.route("https://api.openpoiapi.com/v1/search**", (route) => {
    searchUrl = route.request().url();
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        count: 60,
        scope: "view",
        results: Array.from({ length: 60 }, (_, i) => ({
          name: `カフェ${i}`,
          address: "東京都千代田区1-1",
          prefecture: "東京都",
          city: "千代田区",
          lat: 35.6852 + i * 0.0005,
          lng: 139.7528 + i * 0.0005,
          category: "cafe",
          source: "overture",
          licenses: ["CDLA-Permissive-2.0"],
          attributions: ["Overture Maps Foundation"],
        })),
      }),
    });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?v=1&m=art&c=35.68520,139.75280&z=15.00");
  const input = page.getByLabel("場所を検索");
  // スマホキーボードの改行キーが「検索」キーになる
  await expect(input).toHaveAttribute("enterkeyhint", "search");
  await input.fill("カフェ");
  await input.press("Enter");
  await expect(page.getByText("60件", { exact: true })).toBeVisible();
  await expect(page.getByText("検索中…")).toHaveCount(0);
  // アイコンタップと同じく、送信でフォーカスが外れてキーボードが閉じる
  await expect(input).not.toBeFocused();
  expect(new URL(searchUrl).searchParams.get("limit")).toBe("100");
  await expect(
    page.locator("search").getByRole("button", { name: /カフェ59/ }),
  ).toHaveCount(1);
  await expect(page.getByTestId("map-pin")).toHaveCount(60);
  // リストはスクロールできる（中身がパネルより高い）
  const scrollable = await page.evaluate(() => {
    const panel = document.querySelector("search div.overflow-y-auto");
    return panel ? panel.scrollHeight > panel.clientHeight : false;
  });
  expect(scrollable).toBe(true);
});
