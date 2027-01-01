import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["tests/setup.ts"],
    include: ["tests/**/*.test.{ts,tsx}", "src/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      // 核モジュールのみ80%ゲート。対象ファイルが増えたらここに追加する。
      include: [
        "src/art/**/*.ts",
        "src/app/url.ts",
        "src/photo/**/*.ts",
        "src/search/**/*.ts",
        "src/export/**/*.ts",
      ],
      exclude: ["**/index.ts", "src/photo/layer.ts", "src/export/run.ts"],
      thresholds: { lines: 80, statements: 80 },
    },
  },
});
