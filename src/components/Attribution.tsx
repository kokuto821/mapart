import { Info } from "lucide-react";
import { useState } from "react";

/**
 * 出典表示。既定は右下のiアイコンだけを常時表示し、タップで文言を展開する
 * （MapLibreのcompact attributionと同じ考え方）。アイコン自体を消す経路はなく、
 * 出典へは常時到達できる（AEL不変条件 attribution_always_visible）。
 * シート（z-50）より前面に置く。
 */
export function Attribution() {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="absolute right-2 bottom-20 z-[70] flex flex-col items-end gap-1">
      {expanded && (
        <div className="max-w-[70vw] rounded bg-white/85 px-1.5 py-0.5 text-left text-[10px] leading-tight text-neutral-700 shadow-sm backdrop-blur">
          © OpenStreetMap contributors / OpenFreeMap
          <br />
          EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH
          (Contains modified Copernicus Sentinel data 2016)
          <br />
          出典：国土地理院（地理院タイル）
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
