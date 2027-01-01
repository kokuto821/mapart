import maplibregl from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { useAppStore } from "../app/store";
import { applyTheme } from "../art/layers";
import {
  effectivePhotoSource,
  PHOTO_SOURCES,
  type PhotoSource,
  type TransformId,
} from "../photo/photo";
import { setMapInstance } from "./instance";
import { MapPins } from "./MapPins";

const PHOTO_LAYER_ID = "photo";

const LIBERTY_STYLE = "https://tiles.openfreemap.org/styles/liberty";

type Unsubscribe = () => void;

/** テーマ適用: スタイル読込時と、テーマ/境界線トグル変更時。 */
function bindThemeSync(map: maplibregl.Map): Unsubscribe {
  const applyCurrentTheme = () => {
    const s = useAppStore.getState();
    applyTheme(map, s.theme, { boundaryVisible: s.boundaryVisible });
  };
  map.on("style.load", applyCurrentTheme);
  let lastTheme = useAppStore.getState().theme;
  let lastBoundary = useAppStore.getState().boundaryVisible;
  return useAppStore.subscribe((s) => {
    if (s.theme === lastTheme && s.boundaryVisible === lastBoundary) return;
    lastTheme = s.theme;
    lastBoundary = s.boundaryVisible;
    if (map.isStyleLoaded()) applyCurrentTheme();
  });
}

/**
 * 写真レイヤー: 遅延読み込みし、実効ソースが変わったときだけ差し替える。
 * 変換・強さの変更は uniform 更新のみでタイル再取得しない。
 */
function bindPhotoLayerSync(map: maplibregl.Map): Unsubscribe {
  let photoLayer: {
    setTransform: (t: TransformId, strength: number) => void;
  } | null = null;
  let photoLayerSource: PhotoSource = "none";
  let photoToken = 0;

  const applyTransform = () => {
    if (!photoLayer) return;
    const s = useAppStore.getState();
    photoLayer.setTransform(s.photo.transform, s.photo.strength);
    map.triggerRepaint();
  };

  const loadPhotoLayer = async (effective: PhotoSource, token: number) => {
    const def = PHOTO_SOURCES.find((src) => src.id === effective);
    if (!def) return;
    try {
      const { PhotoShaderLayer } = await import("../photo/layer");
      if (token !== photoToken) return;
      const layer = new PhotoShaderLayer(PHOTO_LAYER_ID, def);
      photoLayer = layer;
      applyTransform();
      // 文字ラベルは写真の上に残す
      const firstSymbol = map
        .getStyle()
        .layers.find(
          (l) => l.id.startsWith("label_") || l.id.endsWith("_label"),
        )?.id;
      map.addLayer(layer, firstSymbol);
      map.triggerRepaint();
    } catch {
      // 写真レイヤーの読み込み失敗で地図・アートは止めない（部分障害隔離）
      photoLayer = null;
      photoLayerSource = "none";
    }
  };

  const syncPhotoLayer = () => {
    const s = useAppStore.getState();
    const effective = effectivePhotoSource(s.photo.source, s.zoom).source;
    if (effective === photoLayerSource) {
      applyTransform();
      return;
    }
    const token = ++photoToken;
    photoLayerSource = effective;
    if (map.getLayer(PHOTO_LAYER_ID)) map.removeLayer(PHOTO_LAYER_ID);
    photoLayer = null;
    if (effective !== "none") void loadPhotoLayer(effective, token);
  };

  map.on("style.load", syncPhotoLayer);
  const unsubscribe = useAppStore.subscribe((s, prev) => {
    if (s.exporting !== null) return;
    if (s.photo === prev.photo && s.zoom === prev.zoom) return;
    if (map.isStyleLoaded()) syncPhotoLayer();
  });
  return () => {
    photoToken++;
    unsubscribe();
  };
}

/** 中心・ズーム・方位をストアへ反映する（バッジ・出典・コンパスの追随用）。 */
function bindViewSync(
  map: maplibregl.Map,
  setView: (center: [number, number], zoom: number) => void,
): void {
  const syncCenter = () => {
    if (useAppStore.getState().exporting !== null) return;
    const c = map.getCenter();
    setView([c.lng, c.lat], map.getZoom());
  };
  // ズーム中も実効ソース（航空z14境界）・バッジ・出典を追随させる
  map.on("zoom", syncCenter);
  map.on("moveend", syncCenter);
  const syncOrientation = () =>
    useAppStore.getState().setOrientation(map.getBearing(), map.getPitch());
  map.on("rotate", syncOrientation);
  map.on("pitch", syncOrientation);
}

/** UI（現在地・方位磁石ボタン）からの移動要求を反映する。 */
function bindMoveRequests(map: maplibregl.Map): Unsubscribe {
  let lastSeq = useAppStore.getState().pendingMove?.seq ?? 0;
  return useAppStore.subscribe((s) => {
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
}

function createMap(container: HTMLDivElement): maplibregl.Map {
  const s = useAppStore.getState();
  return new maplibregl.Map({
    container,
    style: LIBERTY_STYLE,
    center: s.center,
    zoom: s.zoom,
    attributionControl: false,
    // テーマ切替を即時にし、視覚回帰の決定性も確保する
    fadeDuration: 0,
    // PNG書き出し（Phase 4）と視覚回帰のため描画バッファを保持する
    canvasContextAttributes: { preserveDrawingBuffer: true },
    minZoom: 4,
    maxZoom: 18,
  });
}

/**
 * 全画面の単一 MapLibre インスタンス。
 * モード切替で作り直さず、中心・ズーム・選択場所を引き継ぐ（AEL不変条件）。
 */
export function MapView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const setView = useAppStore((s) => s.setView);
  const [failed, setFailed] = useState(false);
  const [mapObj, setMapObj] = useState<maplibregl.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    let map: maplibregl.Map;
    try {
      map = createMap(containerRef.current);
    } catch {
      // WebGL不可等でも検索・フッター・出典は残す（部分障害隔離）
      setFailed(true);
      return;
    }
    // タイル取得失敗等の error で地図全体を消さない（部分障害隔離）。
    // WebGL不可はコンストラクタ例外で捕捉する。
    map.on("error", () => {});
    setMapObj(map);
    setMapInstance(map);
    // globe投影だと写真シェーダーがz12未満で空白になる（スパイクz11空白現象）。
    // 日本専用アート用途ではmercator固定でよい。
    map.on("style.load", () => map.setProjection({ type: "mercator" }));
    // 視覚回帰テスト用に地図インスタンスを公開する（読み取り専用の想定）
    (window as unknown as { __mapartMap?: maplibregl.Map }).__mapartMap = map;
    const unsubscribes = [
      bindThemeSync(map),
      bindPhotoLayerSync(map),
      bindMoveRequests(map),
    ];
    bindViewSync(map, setView);
    return () => {
      setMapObj(null);
      setMapInstance(null);
      for (const unsubscribe of unsubscribes) unsubscribe();
      map.remove();
    };
  }, [setView]);

  if (failed) {
    return (
      <div
        role="alert"
        className="absolute inset-0 flex items-center justify-center bg-[#f2efe9] px-6 text-center text-sm text-neutral-600"
      >
        地図を表示できませんでした。WebGLが使える対応ブラウザ（最新のChrome /
        Safari / Firefox等）で開き直してください。検索と設定はこのまま使えます。
      </div>
    );
  }
  // MapLibre が container に position:relative を付けるため、外側で全画面にする
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div ref={containerRef} className="h-full w-full" />
      {mapObj && <MapPins map={mapObj} />}
    </div>
  );
}
