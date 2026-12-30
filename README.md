# MapArt

地図をアートにする。日本専用の地図アート Web アプリ（PWA）。

アートモードが主役で、Google Maps のような地図モードは題材探しと構図決めを補助する道具です。
配色テーマ、カスタムテーマ、変異、衛星・航空写真の色変換（可視光スペクトル指数を含む）、
PNG ポスター書き出しを備える予定です。アカウントなし、端末内保存のみ、共有は URL で行います。

## 開発

```sh
pnpm install
pnpm dev
pnpm lint        # Biome
pnpm typecheck
pnpm test        # Vitest
pnpm test:coverage # 核モジュール80%ゲート
pnpm test:e2e    # Playwright（要ブラウザ導入）
pnpm ael:check   # AEL 不変条件チェック（strict）
pnpm build
```

核の不変条件とモジュール境界は `.ael/` に AEL で記述し、CI で `ael check --strict` を必須にしています。

視覚回帰テスト（`tests/e2e/visual.spec.ts`）はローカルと CI の CJK フォント・SwiftShader 描画差（実測 0.98%〜1.31%）を吸収するため `maxDiffPixelRatio: 0.025`（2.5%）を設定しています。主要カテゴリ面積（4.3%〜36%）やテーマ全体変更は確実に検出され、CI 失敗時は `playwright-test-results` アーティファクトに差分画像が保存されます。

## 出典・ライセンス

コードは MIT ライセンスです（LICENSE 参照）。データの出典は以下で、画面に常時表示し、書き出し画像にも埋め込む予定です。

- 地図: © OpenStreetMap contributors / OpenFreeMap
- 衛星: EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016) — CC BY 4.0
- 航空写真: 出典：国土地理院（地理院タイル）
- 検索: OpenPOI API（場所ごとの attributions を詳細に表示）
- スペクトル指数の定義: Awesome Spectral Indices カタログを出典として採用
