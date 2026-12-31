import { Info } from "lucide-react";
import { useState } from "react";
import { useAppStore } from "../app/store";
import { effectivePhotoSource, PHOTO_SOURCES } from "../photo/photo";

/**
 * 出典表示。既定は右下のiアイコンだけを常時表示し、タップで文言を展開する
 * （MapLibreのcompact attributionと同じ考え方）。アイコン自体を消す経路はなく、
 * 出典へは常時到達できる（AEL不変条件 attribution_always_visible）。
 * シート開放中はシート（最前面）が覆うが、閉じれば常時到達できる。
 */
export function Attribution() {
  const [expanded, setExpanded] = useState(false);
  const photoSource = useAppStore((s) => s.photo.source);
  const transform = useAppStore((s) => s.photo.transform);
  const zoom = useAppStore((s) => s.zoom);
  const effective = effectivePhotoSource(photoSource, zoom).source;
  const photoAttribution = PHOTO_SOURCES.find(
    (src) => src.id === effective,
  )?.attribution;
  return (
    <div className="absolute right-2 bottom-20 z-[70] flex flex-col items-end gap-1">
      {expanded && (
        <div className="max-w-[70vw] rounded bg-white/85 px-1.5 py-0.5 text-left text-[10px] leading-tight text-neutral-700 shadow-sm backdrop-blur">
          © OpenStreetMap contributors / OpenFreeMap
          {photoAttribution && (
            <>
              <br />
              {photoAttribution}
            </>
          )}
          {(transform === "exg" ||
            transform === "ngrdi" ||
            transform === "rgbvi") && (
            <>
              <br />
              指数定義: Awesome Spectral Indices
            </>
          )}
          <br />
          OpenPOI API
        </div>
      )}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-label={expanded ? "出典を隠す" : "出典を表示"}
        aria-expanded={expanded}
        className="flex size-7 items-center justify-center rounded-full bg-white/80 text-neutral-700 shadow-sm backdrop-blur"
      >
        <Info className="size-4" aria-hidden />
      </button>
    </div>
  );
}
