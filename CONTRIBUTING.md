# Contributing

ありがとうございます。まずは Issue で相談してください。

- パッケージマネージャは pnpm、lint/format は Biome です
- `pnpm lint && pnpm typecheck && pnpm test && pnpm ael:check` が通る状態で PR を出してください
- `.ael/` の不変条件を変更する PR は、理由を本文に書いてください
- maplibre-gl は v5 系固定です（シェーダーレイヤーとの dedupe のため）
