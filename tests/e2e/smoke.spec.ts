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

test("重ねる要素チップを切り替えるとき、高さが変わらない", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "レイヤー" }).click();
  await expect(page.getByRole("heading", { name: "重ねる要素" })).toBeVisible();
  const chip = page.getByRole("switch", { name: "境界線" });
  const before = await chip.boundingBox();
  await chip.click();
  const after = await chip.boundingBox();
  expect(before).not.toBeNull();
  expect(after?.height).toBe(before?.height);
  expect(after?.width).toBe(before?.width);
});

test("シートを下にドラッグするとき、約18%のピークで止まり、さらに下で閉じる", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "レイヤー" }).click();
  await expect(page.getByRole("heading", { name: "ベース" })).toBeVisible();

  const visibleRatio = () =>
    page.evaluate(() => {
      const sheet = document.querySelector("[data-vaul-drawer]");
      if (!sheet) return 0;
      const rect = sheet.getBoundingClientRect();
      return (window.innerHeight - Math.max(rect.top, 0)) / window.innerHeight;
    });
  const dragHandleTo = async (targetRatio: number) => {
    const handle = page.locator("[data-vaul-handle]");
    const box = await handle.boundingBox({ timeout: 5000 }).catch(() => null);
    if (!box) return;
    const x = box.x + box.width / 2;
    const startY = box.y + box.height / 2;
    const endY = 844 * (1 - targetRatio) + 10;
    await page.mouse.move(x, startY);
    await page.mouse.down();
    await page.mouse.move(x, endY, { steps: 20 });
    await page.mouse.up();
  };

  // 開いた直後は60%
  await expect.poll(visibleRatio).toBeGreaterThan(0.55);
  await expect.poll(visibleRatio).toBeLessThan(0.65);

  // 下にドラッグすると約18%のピークで止まり、タイトルが見えたまま開いている
  await dragHandleTo(0.3);
  await expect.poll(visibleRatio).toBeGreaterThan(0.16);
  await expect.poll(visibleRatio).toBeLessThan(0.2);
  await expect(
    page.locator("[data-vaul-drawer]").getByText("レイヤー", { exact: true }),
  ).toBeVisible();

  // 上にドラッグすると60%以上に戻る
  await dragHandleTo(0.8);
  await expect.poll(visibleRatio).toBeGreaterThan(0.55);

  // ピークより下までスワイプすると閉じる（ドラッグ判定がCIで
  // 取りこぼされることがあるため、閉じるまで最大3回引く）
  for (let i = 0; i < 3 && (await visibleRatio()) >= 0.2; i++) {
    if (!(await page.locator("[data-vaul-drawer]").isVisible())) break;
    await dragHandleTo(0.21);
    await page.waitForTimeout(500);
  }
  await expect.poll(visibleRatio).toBeLessThan(0.2);
  for (let i = 0; i < 3; i++) {
    if (!(await page.locator("[data-vaul-drawer]").isVisible())) break;
    await dragHandleTo(0.02);
    await page.waitForTimeout(500);
  }
  await expect(page.locator("[data-vaul-drawer]")).toBeHidden();
});

test("シートを短く引くとき、隣のスナップへ移り、少しだけでは戻る", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "レイヤー" }).click();
  await expect(page.getByRole("heading", { name: "ベース" })).toBeVisible();

  const visibleRatio = () =>
    page.evaluate(() => {
      const sheet = document.querySelector("[data-vaul-drawer]");
      if (!sheet) return 0;
      const rect = sheet.getBoundingClientRect();
      return (window.innerHeight - Math.max(rect.top, 0)) / window.innerHeight;
    });
  // ゆっくり引く（速度ではなく距離で判定させる）
  const dragSlowlyBy = async (dy: number, fromContent = false) => {
    const handle = page.locator("[data-vaul-handle]");
    const box = await handle.boundingBox();
    if (!box) throw new Error("handle not found");
    const x = box.x + box.width / 2;
    const startY = fromContent ? box.y + 90 : box.y + box.height / 2;
    await page.mouse.move(x, startY);
    await page.mouse.down();
    const steps = 14;
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(x, startY + (dy * i) / steps);
      await page.waitForTimeout(30);
    }
    await page.waitForTimeout(150);
    await page.mouse.up();
  };

  await expect.poll(visibleRatio).toBeGreaterThan(0.55);
  // 少しだけ（20px）では60%に戻る
  await dragSlowlyBy(20);
  await expect.poll(visibleRatio).toBeGreaterThan(0.55);
  await expect.poll(visibleRatio).toBeLessThan(0.65);
  // 短く（70px）下へ引くとピークへ移る（中点の約165pxまで引かなくてよい）
  await dragSlowlyBy(70);
  await expect.poll(visibleRatio).toBeGreaterThan(0.16);
  await expect.poll(visibleRatio).toBeLessThan(0.25);
  // 中身の上を上へ引くとシートが広がる（中身スクロールに取られない。
  // アニメーション中の掴み損ねに備え、落ち着いてから最大3回引く）
  await page.waitForTimeout(600);
  for (let i = 0; i < 3 && (await visibleRatio()) <= 0.55; i++) {
    await dragSlowlyBy(-70, true);
    await page.waitForTimeout(500);
  }
  await expect.poll(visibleRatio).toBeGreaterThan(0.55);
  // 短く上へ引くと全画面へ移る
  await dragSlowlyBy(-70);
  await expect.poll(visibleRatio).toBeGreaterThan(0.9);
});
