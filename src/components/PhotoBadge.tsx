import { useAppStore } from "../app/store";
import { effectivePhotoSource } from "../photo/photo";

/**
 * ズーム範囲外の写真表示バッジ（衛星拡大表示／航空→衛星フォールバック）。
 * 操作は制限せず、表示状態だけを示す（技術仕様書 §5、Phase 2 で確定）。
 */
export function PhotoBadge() {
  const photoSource = useAppStore((s) => s.photo.source);
  const zoom = useAppStore((s) => s.zoom);
  const { badge } = effectivePhotoSource(photoSource, zoom);
  if (!badge) return null;
  return (
    <div className="absolute top-16 left-1/2 z-40 pointer-events-none -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
      {badge}
    </div>
  );
}
