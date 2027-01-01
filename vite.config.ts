import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 更新プロンプトUIは無いので prompt だと新SWが待機したまま
      // 旧シェルが配信され続ける（2026-12-30 衛星が「準備中」のまま）。
      // autoUpdate で新版を即時有効化する。
      registerType: "autoUpdate",
      manifest: {
        name: "MapArt",
        short_name: "MapArt",
        description: "地図をアートにする。日本専用の地図アートアプリ。",
        lang: "ja",
        id: "/",
        start_url: "/",
        display: "standalone",
        theme_color: "#f2efe9",
        background_color: "#f2efe9",
        icons: [
          {
            src: "icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any",
          },
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
      workbox: {
        // アプリシェルのみキャッシュする。タイルはキャッシュしない。
        globPatterns: ["**/*.{js,css,html,svg}"],
        // 写真シェーダーは遅延読み込み。初期シェルには含めない
        globIgnores: ["**/layer-*.js"],
        runtimeCaching: [],
      },
    }),
  ],
});
