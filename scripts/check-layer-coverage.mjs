#!/usr/bin/env node
/**
 * Liberty スタイルのレイヤー分類カバレッジ検査（CIゲート）。
 * フィクスチャ（111レイヤー）全件が layer-categories.json で分類済みで、
 * 写像表に余分なエントリがないことを機械検査する。
 * スタイル更新でレイヤーが増えたら、フィクスチャと写像表を更新すること。
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const layers = JSON.parse(
  readFileSync(join(root, "tests/fixtures/liberty-layers.json"), "utf8"),
);
const table = JSON.parse(
  readFileSync(join(root, "src/art/layer-categories.json"), "utf8"),
);

const ids = layers.map((l) => l.id);
const unclassified = ids.filter((id) => !(id in table));
const extras = Object.keys(table).filter((id) => !ids.includes(id));
const valid = new Set([
  "background",
  "water",
  "green",
  "road",
  "building",
  "rail",
  "label",
  "hide",
]);
const invalid = Object.entries(table).filter(([, cat]) => !valid.has(cat));

if (unclassified.length > 0 || extras.length > 0 || invalid.length > 0) {
  console.error("レイヤー分類カバレッジ検査に失敗:");
  if (unclassified.length > 0)
    console.error(`  未分類: ${unclassified.join(", ")}`);
  if (extras.length > 0) console.error(`  写像表の余分: ${extras.join(", ")}`);
  if (invalid.length > 0)
    console.error(`  不正な分類: ${invalid.map(([id]) => id).join(", ")}`);
  console.error(
    "修正: src/art/layer-categories.json に分類を追加してください（未知レイヤーは原色維持が既定ですが、網羅性はこのゲートで守ります）。",
  );
  process.exit(1);
}
console.log(`レイヤー分類カバレッジ OK: ${ids.length}件すべて分類済み`);
