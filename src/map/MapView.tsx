import maplibregl from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { useAppStore } from "../app/store";

const LIBERTY_STYLE = "https://tiles.openfreemap.org/styles/liberty";

/**
 * 全画面の単一 MapLibre インスタンス。
 * モード切替で作り直さず、中心・ズーム・選択場所を引き継ぐ（AEL不変条件）。
 */
export function MapView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const setView = useAppStore((s) => s.setView);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: LIBERTY_STYLE,
        center: useAppStore.getState().center,
        zoom: useAppStore.getState().zoom,
        attributionControl: false,
        minZoom: 4,
        maxZoom: 18,
      });
    } catch {
      // WebGL不可等でも検索・フッター・出典は残す（部分障害隔離）
      setFailed(true);
      return;
    }
    map.on("error", () => setFailed(true));
    map.on("moveend", () => {
      const c = map.getCenter();
      setView([c.lng, c.lat], map.getZoom());
    });
    const syncOrientation = () =>
      useAppStore.getState().setOrientation(map.getBearing(), map.getPitch());
    map.on("rotate", syncOrientation);
    map.on("pitch", syncOrientation);
    // UI（現在地・方位磁石ボタン）からの移動要求を反映する
    let lastSeq = useAppStore.getState().pendingMove?.seq ?? 0;
    const unsubscribe = useAppStore.subscribe((s) => {
      const move = s.pendingMove;
      if (!move || move.seq === lastSeq) return;
      lastSeq = move.seq;
      map.easeTo({
        center: move.center,
        zoom: move.zoom,
        bearing: move.bearing,
        pitch: move.pitch,
      });
    });
    return () => {
      unsubscribe();
      map.remove();
    };
  }, [setView]);

  if (failed) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-[#f2efe9] px-6 text-center text-sm text-neutral-600">
        地図を表示できませんでした。対応ブラウザで開き直してください。
      </div>
    );
  }
  return <div ref={containerRef} className="absolute inset-0" />;
}
