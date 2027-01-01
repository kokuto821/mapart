/**
 * ボトムシートを離したときの行き先判定（Googleマップ寄りの感触調整）。
 *
 * vaul既定は「最寄りスナップの中点まで引く」＋「速度はドラッグ全体の平均」
 * なので、60%→ピークは画面の約20%（844px画面で約165px）引かないと移らず、
 * ゆっくり引いて最後にフリックしても速度が薄まって効かない。
 * ここでは離す瞬間の速度で投影し、隣スナップまでの距離の15%引けば移る。
 */

export const SHEET_SNAP_POINTS = [0.21, 0.6, 1] as const;

/** 隣スナップへ移るのに必要な、スナップ間距離に対する割合（vaul既定は中点=0.5） */
const MOVE_RATIO = 0.15;
/** 離す瞬間の速度を何ms分投影するか */
const PROJECTION_MS = 160;
/** この速度（px/ms）以上のフリックは端のスナップまで飛ぶ */
const FLING_VELOCITY = 1.0;
/** ピークから下へこの距離（px）引いたら閉じる（旧: ヘッダー60px） */
const CLOSE_DRAG_PX = 40;
/** ピークからのフリック閉じ: 最低距離と最低速度 */
const CLOSE_FLICK_PX = 12;
const CLOSE_FLICK_VELOCITY = 0.45;

export interface SheetRelease {
  /** ドラッグ開始時のスナップ（画面高に対する割合） */
  startSnap: number;
  /** シートが実際に動いた距離px（下向き正） */
  draggedPx: number;
  /** 離す瞬間の速度px/ms（下向き正） */
  velocityPxPerMs: number;
  viewportHeight: number;
}

export function decideSheetSnap({
  startSnap,
  draggedPx,
  velocityPxPerMs,
  viewportHeight,
}: SheetRelease): number | "close" {
  const startIndex = SHEET_SNAP_POINTS.findIndex((p) => p === startSnap);
  if (startIndex === -1 || viewportHeight <= 0) return startSnap;
  // シート自体が動いていない＝中身スクロール等なので速度だけで動かさない
  if (Math.abs(draggedPx) < 4) return startSnap;
  // 引いた向きと逆の速度は無視する（戻しながら離したら戻る）
  const velocity =
    Math.sign(velocityPxPerMs) === Math.sign(draggedPx) ||
    Math.abs(draggedPx) < 2
      ? velocityPxPerMs
      : 0;
  const effectivePx = draggedPx + velocity * PROJECTION_MS;
  const direction = Math.sign(effectivePx);
  if (direction === 0) return startSnap;

  // ピークから下へ引いたら閉じる
  if (startIndex === 0 && direction > 0) {
    const flickClose =
      draggedPx >= CLOSE_FLICK_PX && velocity >= CLOSE_FLICK_VELOCITY;
    return draggedPx >= CLOSE_DRAG_PX || flickClose ? "close" : startSnap;
  }
  // 速いフリックは端まで飛ぶ
  if (Math.abs(velocity) >= FLING_VELOCITY) {
    return direction > 0 ? 0.21 : 1;
  }
  // 投影位置に最寄りのスナップ（長く引いたときの飛び越し用）
  const projected = startSnap - effectivePx / viewportHeight;
  const nearest = SHEET_SNAP_POINTS.reduce((best, point) =>
    Math.abs(point - projected) < Math.abs(best - projected) ? point : best,
  );
  if (nearest !== startSnap) return nearest;
  // 最寄りが元の位置でも、隣までの15%引いていれば1段移る
  const nextIndex = startIndex - direction;
  const next = SHEET_SNAP_POINTS[nextIndex];
  if (next === undefined) return startSnap;
  const gapPx = Math.abs(next - startSnap) * viewportHeight;
  return Math.abs(effectivePx) >= gapPx * MOVE_RATIO ? next : startSnap;
}

export interface PointerSample {
  y: number;
  t: number;
}

/** 直近windowMsのサンプルから離す瞬間の速度（px/ms、下向き正）を出す */
export function releaseVelocity(
  samples: PointerSample[],
  windowMs = 100,
): number {
  const last = samples[samples.length - 1];
  if (!last) return 0;
  const first = samples.find((s) => last.t - s.t <= windowMs);
  if (!first || first === last || last.t === first.t) return 0;
  return (last.y - first.y) / (last.t - first.t);
}
