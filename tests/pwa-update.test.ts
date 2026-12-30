import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// 2026-12-30: registerType "prompt" なのに更新プロンプトUIが無く、
// デプロイ済みの衛星アートがスマホで「準備中」のまま見えた。
// prompt に戻すなら useRegisterSW の更新UIを実装すること。
describe("PWA更新方式", () => {
  it("autoUpdateで新版が即時有効化される", () => {
    const config = readFileSync("vite.config.ts", "utf8");
    expect(config).toContain('registerType: "autoUpdate"');
    expect(config).not.toContain('registerType: "prompt"');
  });
});
