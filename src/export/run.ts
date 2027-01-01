import {
  attributionLines,
  captionText,
  isBlankPixels,
  type PhotoSource,
  type PosterPresetId,
  presetSize,
  type TransformId,
  zoomCorrection,
} from "./poster";

/** MapLibre Map のうち書き出しに必要な面だけ（構造的型で境界を保つ）。 */
export interface ExportableMap {
  getCanvas(): HTMLCanvasElement;
  getContainer(): HTMLElement;
  getZoom(): number;
  setZoom(zoom: number): void;
  setPixelRatio(ratio: number): void;
  resize(): void;
  loaded(): boolean;
  areTilesLoaded(): boolean;
  triggerRepaint(): void;
  once(type: "render", listener: () => void): void;
}

export interface PosterOptions {
  preset: PosterPresetId;
  caption: boolean;
  placeName: string | null;
  center: [number, number];
  photoSource: PhotoSource;
  transform: TransformId;
  onProgress?: (stage: string) => void;
}

const TILE_TIMEOUT_MS = 30_000;

function waitForTiles(map: ExportableMap): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const poll = () => {
      if (map.loaded() && map.areTilesLoaded()) {
        // idle単独に頼らず、renderイベントで描画確定を待つ（スパイク条件）
        map.once("render", () => resolve());
        map.triggerRepaint();
        return;
      }
      if (Date.now() - start > TILE_TIMEOUT_MS) {
        reject(new Error("タイルの読み込みが終わりませんでした"));
        return;
      }
      setTimeout(poll, 200);
    };
    poll();
  });
}

function drawCaption(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: PosterOptions,
): void {
  const lines = attributionLines(options.photoSource, options.transform);
  ctx.textBaseline = "bottom";
  // 出典は常時焼き込む（AEL不変条件）。右下に小さく、白フチで読めるように。
  ctx.font = `${Math.max(20, Math.round(width * 0.014))}px sans-serif`;
  ctx.textAlign = "right";
  lines.forEach((line, i) => {
    const y = height - 16 - (lines.length - 1 - i) * Math.round(width * 0.02);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.strokeText(line, width - 20, y);
    ctx.fillStyle = "rgba(30,30,30,0.9)";
    ctx.fillText(line, width - 20, y);
  });
  if (!options.caption) return;
  ctx.textAlign = "left";
  ctx.font = `600 ${Math.round(width * 0.032)}px sans-serif`;
  const text = captionText(options.placeName, options.center);
  // 出典ブロックと衝突しないようキャプションはその上に置く
  const y =
    height -
    24 -
    lines.length * Math.round(width * 0.02) -
    Math.round(width * 0.02);
  ctx.lineWidth = 6;
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.strokeText(text, 28, y);
  ctx.fillStyle = "rgba(30,30,30,0.92)";
  ctx.fillText(text, 28, y);
}

function assertNotBlank(canvas: HTMLCanvasElement): void {
  const sample = document.createElement("canvas");
  sample.width = 64;
  sample.height = 64;
  const ctx = sample.getContext("2d");
  if (!ctx) return;
  ctx.drawImage(canvas, 0, 0, 64, 64);
  const pixels = ctx.getImageData(0, 0, 64, 64).data;
  if (isBlankPixels(pixels)) {
    throw new Error("書き出し結果が真っ白でした");
  }
}

/**
 * 表示中マップを目標寸法へ一時リサイズしてPNG化する。
 * 構図保持のためズーム補正し、pixelRatio:1で正確なピクセル数にする。
 * 終了時（成功・失敗とも）元の寸法・ズーム・pixelRatioへ戻す。
 */
let exportInFlight = false;

export async function exportPoster(
  map: ExportableMap,
  options: PosterOptions,
): Promise<Blob> {
  if (exportInFlight) throw new Error("書き出し中です");
  exportInFlight = true;
  try {
    return await exportPosterInner(map, options);
  } finally {
    exportInFlight = false;
  }
}

async function exportPosterInner(
  map: ExportableMap,
  options: PosterOptions,
): Promise<Blob> {
  const target = presetSize(options.preset);
  const container = map.getContainer();
  const view = { width: container.clientWidth, height: container.clientHeight };
  const originalZoom = map.getZoom();
  const originalStyle = container.getAttribute("style");
  options.onProgress?.("地図をポスターサイズにしています…");
  try {
    map.setPixelRatio(1);
    container.style.width = `${target.width}px`;
    container.style.height = `${target.height}px`;
    map.resize();
    map.setZoom(originalZoom + zoomCorrection(view, target));
    options.onProgress?.("タイルを読み込んでいます…");
    await waitForTiles(map);
    if (options.photoSource !== "none") {
      // 写真シェーダーのテクスチャ到着はareTilesLoadedに含まれないため、
      // 数フレーム描画を回して到着を待つ
      for (let i = 0; i < 3; i++) {
        await new Promise<void>((resolve) => {
          map.once("render", () => resolve());
          map.triggerRepaint();
        });
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
      await waitForTiles(map);
    }
    options.onProgress?.("PNGを作っています…");
    const out = document.createElement("canvas");
    out.width = target.width;
    out.height = target.height;
    const ctx = out.getContext("2d");
    if (!ctx) throw new Error("canvasを作成できませんでした");
    ctx.drawImage(map.getCanvas(), 0, 0, target.width, target.height);
    // キャプション文字で空白検出が誤魔化されないよう、焼き込み前に検査する
    assertNotBlank(out);
    drawCaption(ctx, target.width, target.height, options);
    const blob = await new Promise<Blob | null>((resolve) =>
      out.toBlob(resolve, "image/png"),
    );
    if (!blob) throw new Error("PNGを作成できませんでした");
    return blob;
  } finally {
    if (originalStyle === null) container.removeAttribute("style");
    else container.setAttribute("style", originalStyle);
    map.setPixelRatio(window.devicePixelRatio || 1);
    map.resize();
    map.setZoom(originalZoom);
    map.triggerRepaint();
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
