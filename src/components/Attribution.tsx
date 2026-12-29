import { useState } from "react";

/**
 * 出典表示。常時表示し、消す経路を持たない（AEL不変条件 attribution_always_visible）。
 * タップで展開する。
 */
export function Attribution() {
  const [expanded, setExpanded] = useState(false);
  return (
    <button
      type="button"
      onClick={() => setExpanded((v) => !v)}
      className="absolute right-2 bottom-20 z-[70] max-w-[70vw] rounded bg-white/80 px-1.5 py-0.5 text-left text-[10px] leading-tight text-neutral-700 shadow-sm backdrop-blur"
      aria-expanded={expanded}
    >
      {expanded ? (
        <span>
          © OpenStreetMap contributors / OpenFreeMap
          <br />
          EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH
          (Contains modified Copernicus Sentinel data 2016)
          <br />
          出典：国土地理院（地理院タイル）
          <br />
          OpenPOI API
        </span>
      ) : (
        <span>© OpenStreetMap contributors / OpenFreeMap</span>
      )}
    </button>
  );
}
