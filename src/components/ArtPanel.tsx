import { Dices, Share2, Trash2 } from "lucide-react";
import { useState } from "react";
import { HexColorPicker } from "react-colorful";
import { useAppStore } from "../app/store";
import { serializeUrlState } from "../app/url";
import {
  deleteCustomTheme,
  loadCustomThemes,
  saveCustomTheme,
} from "../art/storage";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  type Category,
  type MutationCandidate,
  mutateTheme,
  PRESET_THEMES,
  type Theme,
} from "../art/theme";
import {
  POSTER_PRESETS,
  type PosterPresetId,
  posterFilename,
  presetSize,
  zoomCorrection,
} from "../export/poster";
import { downloadBlob, exportPoster } from "../export/run";
import { getMapInstance } from "../map/instance";
import { effectivePhotoSource, TRANSFORMS } from "../photo/photo";

function Swatches({ theme, testId }: { theme: Theme; testId?: string }) {
  return (
    <span className="flex overflow-hidden rounded-md border border-neutral-200">
      {CATEGORIES.map((cat) => (
        <span
          key={cat}
          data-testid={testId}
          className="h-5 flex-1"
          style={{ backgroundColor: theme.colors[cat] }}
        />
      ))}
    </span>
  );
}

/**
 * アートシート中身: 現在テーマ・プリセット・変異・カスタム編集・保存・共有。
 * PNG書き出しは Phase 4（置き場のみ）。
 */
export function ArtPanel() {
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const updateThemeColor = useAppStore((s) => s.updateThemeColor);
  const toggleCategoryVisible = useAppStore((s) => s.toggleCategoryVisible);
  const photo = useAppStore((s) => s.photo);
  const setPhotoTransform = useAppStore((s) => s.setPhotoTransform);
  const setPhotoStrength = useAppStore((s) => s.setPhotoStrength);
  const [candidates, setCandidates] = useState<MutationCandidate[]>([]);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 100000));
  const [editing, setEditing] = useState<Category>("water");
  const [saveName, setSaveName] = useState("");
  const [customThemes, setCustomThemes] = useState<Theme[]>(() =>
    loadCustomThemes(),
  );
  const [message, setMessage] = useState<string | null>(null);
  const [preset, setPreset] = useState<PosterPresetId>("square");
  const [caption, setCaption] = useState(true);
  const exporting = useAppStore((s) => s.exporting);
  const setExporting = useAppStore((s) => s.setExporting);
  const [exportError, setExportError] = useState<string | null>(null);

  const mutate = () => {
    const nextSeed = seed + 1;
    setSeed(nextSeed);
    setCandidates(mutateTheme(theme, nextSeed));
  };

  const save = () => {
    const name = saveName.trim() || theme.name;
    const saved = { ...theme, name };
    setCustomThemes(saveCustomTheme(saved));
    setTheme(saved);
    setSaveName("");
    setMessage(`「${name}」を保存しました`);
  };

  const shareUrl = () => {
    const s = useAppStore.getState();
    return `${window.location.origin}${window.location.pathname}${serializeUrlState(
      {
        mode: s.mode,
        center: s.center,
        zoom: s.zoom,
        theme: s.theme,
        photo: s.photo,
        placeName: s.selectedPlace?.name ?? s.placeName,
      },
    )}`;
  };

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl());
      setMessage("URLをコピーしました");
    } catch {
      setMessage("コピーできませんでした");
    }
  };

  const share = async () => {
    try {
      await navigator.share({ title: "MapArt", url: shareUrl() });
    } catch {
      // 共有シートを閉じた場合などは黙る
    }
  };

  const exportPng = async () => {
    const map = getMapInstance();
    if (!map) {
      setExportError("地図がまだ表示されていません");
      return;
    }
    const s = useAppStore.getState();
    setExportError(null);
    setMessage(null);
    setExporting("準備しています…");
    try {
      const blob = await exportPoster(map, {
        preset,
        caption,
        placeName: s.selectedPlace?.name ?? s.placeName,
        center: s.center,
        // 書き出しズームで航空/衛星の境界を跨ぐ場合も出典を実効ソースに合わせる
        photoSource: effectivePhotoSource(
          s.photo.source,
          s.zoom +
            zoomCorrection(
              {
                width: map.getContainer().clientWidth,
                height: map.getContainer().clientHeight,
              },
              presetSize(preset),
            ),
        ).source,
        transform: s.photo.transform,
        onProgress: setExporting,
      });
      downloadBlob(
        blob,
        posterFilename(s.selectedPlace?.name ?? s.placeName, s.theme.name),
      );
      setMessage("PNGを保存しました");
    } catch (e) {
      setExportError(e instanceof Error ? e.message : "書き出しに失敗しました");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="flex flex-col text-neutral-700">
      <section>
        <h2 className="text-sm font-semibold text-neutral-700">テーマ</h2>
        <p className="mt-2 text-base font-semibold">現在：{theme.name}</p>
        <div className="mt-1">
          <Swatches theme={theme} testId="theme-swatch" />
        </div>

        <h3 className="mt-5 text-xs font-semibold text-neutral-500">
          プリセット
        </h3>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {PRESET_THEMES.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => setTheme(preset)}
              aria-pressed={theme.name === preset.name}
              className={`rounded-xl border p-2 text-left ${
                theme.name === preset.name
                  ? "border-sky-600 bg-sky-50"
                  : "border-neutral-200 bg-white"
              }`}
            >
              <Swatches theme={preset} />
              <span className="mt-1 block text-xs font-medium">
                {preset.name}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between">
          <h3 className="text-xs font-semibold text-neutral-500">変異</h3>
          <button
            type="button"
            onClick={mutate}
            className="flex items-center gap-1 rounded-full bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white"
          >
            <Dices className="size-4" aria-hidden />
            変異させる
          </button>
        </div>
        {candidates.length > 0 && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            {candidates.map((candidate, i) => (
              <button
                key={candidate.theme.name}
                type="button"
                aria-label={`変異候補${i + 1}を適用`}
                onClick={() => setTheme(candidate.theme)}
                className="rounded-xl border border-neutral-200 bg-white p-2 text-left"
              >
                <Swatches theme={candidate.theme} />
                <span className="mt-1 block text-xs">
                  {candidate.theme.name}
                </span>
              </button>
            ))}
          </div>
        )}

        <h3 className="mt-5 text-xs font-semibold text-neutral-500">
          カスタム編集
        </h3>
        <ul className="mt-2 divide-y divide-neutral-100">
          {CATEGORIES.map((cat) => (
            <li key={cat} className="flex items-center gap-2 py-1.5">
              <button
                type="button"
                aria-label={`${CATEGORY_LABELS[cat]}の色を編集`}
                aria-pressed={editing === cat}
                onClick={() => setEditing(cat)}
                className={`size-7 shrink-0 rounded-md border ${
                  editing === cat
                    ? "border-sky-600 ring-2 ring-sky-200"
                    : "border-neutral-300"
                }`}
                style={{ backgroundColor: theme.colors[cat] }}
              />
              <span className="flex-1 text-sm">{CATEGORY_LABELS[cat]}</span>
              <span className="font-mono text-xs text-neutral-500">
                {theme.colors[cat]}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={theme.visible[cat]}
                aria-label={`${CATEGORY_LABELS[cat]}を表示`}
                onClick={() => toggleCategoryVisible(cat)}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                  theme.visible[cat] ? "bg-sky-600" : "bg-neutral-300"
                }`}
              >
                <span
                  className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${
                    theme.visible[cat] ? "left-[22px]" : "left-0.5"
                  }`}
                />
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex justify-center" data-vaul-no-drag>
          <HexColorPicker
            color={theme.colors[editing]}
            onChange={(color) => updateThemeColor(editing, color)}
          />
        </div>

        <div className="mt-5 flex gap-2">
          <input
            aria-label="テーマ名"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder="テーマ名を付けて保存"
            className="min-w-0 flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={save}
            className="shrink-0 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white"
          >
            保存する
          </button>
        </div>

        {customThemes.length > 0 && (
          <>
            <h3 className="mt-5 text-xs font-semibold text-neutral-500">
              保存済みテーマ
            </h3>
            <ul className="mt-2 space-y-2">
              {customThemes.map((custom) => (
                <li key={custom.name} className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`${custom.name}を適用`}
                    onClick={() => setTheme(custom)}
                    className="flex-1 rounded-xl border border-neutral-200 bg-white p-2 text-left"
                  >
                    <Swatches theme={custom} />
                    <span className="mt-1 block text-xs font-medium">
                      {custom.name}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`${custom.name}を削除`}
                    onClick={() =>
                      setCustomThemes(deleteCustomTheme(custom.name))
                    }
                    className="rounded-full p-2 text-neutral-500 hover:bg-neutral-100"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className={photo.source !== "none" ? "-order-1 mb-8" : "mt-8"}>
        <h2 className="text-sm font-semibold text-neutral-700">写真の色変換</h2>
        {photo.source === "none" ? (
          <p className="mt-1 text-xs text-neutral-500">
            レイヤーで衛星・航空写真を選ぶと色変換できます
          </p>
        ) : (
          <>
            <div className="mt-2 flex flex-wrap gap-2">
              {TRANSFORMS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={photo.transform === t.id}
                  onClick={() => setPhotoTransform(t.id)}
                  className={
                    photo.transform === t.id
                      ? "rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white"
                      : "rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-600"
                  }
                >
                  {t.label}
                </button>
              ))}
            </div>
            <label className="mt-4 block text-xs font-semibold text-neutral-500">
              変換の強さ
              <input
                type="range"
                data-vaul-no-drag
                aria-label="変換の強さ"
                min={0}
                max={1}
                step={0.01}
                value={photo.strength}
                onChange={(e) => setPhotoStrength(Number(e.target.value))}
                className="mt-1 w-full"
              />
            </label>
          </>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-semibold text-neutral-700">
          書き出し・共有
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={copyUrl}
            className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white"
          >
            URLをコピー
          </button>
          {"share" in navigator && (
            <button
              type="button"
              onClick={share}
              className="flex items-center gap-1 rounded-lg border border-neutral-300 px-4 py-2 text-sm font-semibold"
            >
              <Share2 className="size-4" aria-hidden />
              共有する
            </button>
          )}
        </div>
        <fieldset className="mt-4 flex flex-wrap items-center gap-2">
          <legend className="sr-only">ポスターサイズ</legend>
          {POSTER_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={preset === p.id}
              disabled={exporting !== null}
              onClick={() => setPreset(p.id)}
              className={
                preset === p.id
                  ? "rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white"
                  : "rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-600"
              }
            >
              {p.label}
            </button>
          ))}
          <label className="flex items-center gap-1 text-sm">
            <input
              type="checkbox"
              disabled={exporting !== null}
              checked={caption}
              onChange={(e) => setCaption(e.target.checked)}
            />
            キャプション
          </label>
        </fieldset>
        <button
          type="button"
          onClick={exportPng}
          disabled={exporting !== null}
          className="mt-3 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {exportError ? "PNG保存を再試行" : "PNG保存"}
        </button>
        {exportError && (
          <p role="alert" className="mt-2 text-xs text-red-600">
            {exportError}。もう一度お試しください。
          </p>
        )}
        {message && (
          <p role="status" className="mt-2 text-xs text-neutral-500">
            {message}
          </p>
        )}
      </section>
    </div>
  );
}
