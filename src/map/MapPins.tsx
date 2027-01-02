import {
  BedDouble,
  CakeSlice,
  Coffee,
  Croissant,
  GraduationCap,
  Landmark,
  type LucideIcon,
  MapPin as MapPinIcon,
  Martini,
  ShoppingBag,
  Soup,
  Stethoscope,
  TrainFront,
  Trees,
  Utensils,
} from "lucide-react";
import maplibregl from "maplibre-gl";
import { useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { useAppStore } from "../app/store";
import {
  buildPins,
  type MapPin,
  type PinIconKey,
  pinScaleForZoom,
} from "../search/pins";
import { recordSearchHistory } from "../search/search";

const PIN_ICONS: Record<PinIconKey, LucideIcon> = {
  cafe: Coffee,
  restaurant: Utensils,
  ramen: Soup,
  bakery: Croissant,
  sweets: CakeSlice,
  bar: Martini,
  shop: ShoppingBag,
  station: TrainFront,
  park: Trees,
  hotel: BedDouble,
  hospital: Stethoscope,
  school: GraduationCap,
  shrine: Landmark,
  default: MapPinIcon,
};

/**
 * 検索結果のかわいいピン（しずく型＋カテゴリアイコン）。
 * OpenPOIに写真フィールドが無いため写真ピンは作れない。
 * 選択ピンは大きく＋名前ラベル、タップで場所詳細を開く。
 */
const scaleTargets = new WeakMap<
  HTMLElement,
  { graphic: HTMLElement | null; label: HTMLElement | null }
>();

/** ピン要素へズーム倍率を当てる（マーカーは作り直さない）。 */
function applyPinScale(element: HTMLElement, scale: number): void {
  let targets = scaleTargets.get(element);
  if (targets === undefined) {
    targets = {
      graphic: element.querySelector<HTMLElement>(
        '[data-testid="map-pin-graphic"]',
      ),
      label: element.querySelector<HTMLElement>(
        '[data-testid="map-pin-label"]',
      ),
    };
    // 選択ラベルは後から付くことがあるので、見つかるまではキャッシュしない
    if (targets.graphic !== null && targets.label !== null) {
      scaleTargets.set(element, targets);
    }
  }
  const { graphic, label } = targets;
  if (graphic !== null) {
    graphic.style.transform = `scale(${scale})`;
  }
  // 名前ラベルは倍率に追随させず、縮んだピンの先のすぐ下へ置く（読みやすさ維持）
  const baseHeight = Number(element.dataset.pinHeight ?? 0);
  if (label !== null && baseHeight > 0) {
    label.style.top = `${baseHeight * scale + 2}px`;
  }
}

/** しずく型ピンの見た目（丸＋白い三角＋選択時の名前ラベル）。 */
function PinGraphic({ pin }: { pin: MapPin }) {
  const Icon = PIN_ICONS[pin.style.icon];
  const size = pin.selected ? 56 : 44;
  return (
    <span className="relative flex flex-col items-center">
      <span
        data-testid="map-pin-graphic"
        className="flex flex-col items-center"
        style={{ transformOrigin: "50% 100%" }}
      >
        <span
          className="flex items-center justify-center rounded-full border-[3px] border-white text-white"
          style={{
            width: size,
            height: size,
            backgroundColor: pin.style.color,
          }}
        >
          <Icon size={pin.selected ? 28 : 21} strokeWidth={2.2} aria-hidden />
        </span>
        <span
          aria-hidden
          data-testid="map-pin-tip"
          style={{
            width: 0,
            height: 0,
            marginTop: -3,
            borderLeft: `${pin.selected ? 9 : 7}px solid transparent`,
            borderRight: `${pin.selected ? 9 : 7}px solid transparent`,
            // 三角（しずくの先）は白。丸の白フチとつながる
            borderTop: `${pin.selected ? 14 : 11}px solid #ffffff`,
          }}
        />
      </span>
      {pin.selected && (
        <span
          data-testid="map-pin-label"
          className="absolute left-1/2 max-w-40 -translate-x-1/2 truncate rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-bold text-neutral-800 shadow"
          style={{ top: "calc(100% + 2px)" }}
        >
          {pin.place.name}
        </span>
      )}
    </span>
  );
}

interface PinEntry {
  element: HTMLButtonElement;
  marker: maplibregl.Marker;
  selected: boolean;
  render: (pin: MapPin) => void;
  unmount: () => void;
}

/** ピン1件分のボタン要素を作る（タップで場所詳細を開く）。 */
function createPinElement(pin: MapPin): {
  element: HTMLButtonElement;
  render: (pin: MapPin) => void;
  unmount: () => void;
} {
  const element = document.createElement("button");
  element.type = "button";
  element.className =
    "rounded-full outline-none focus-visible:ring-4 focus-visible:ring-sky-400";
  element.style.cssText = [
    "background:none",
    "border:none",
    "padding:0",
    "cursor:pointer",
    "filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))",
  ].join(";");
  const root = createRoot(element);
  const render = (next: MapPin) => {
    const size = next.selected ? 56 : 44;
    element.setAttribute(
      "aria-label",
      next.selected
        ? `${next.place.name}のピン（選択中）`
        : `${next.place.name}のピン`,
    );
    element.setAttribute("aria-pressed", String(next.selected));
    element.dataset.testid = next.selected ? "map-pin-selected" : "map-pin";
    // 等倍時のピン全高（丸＋三角−重なり）。ラベル位置計算用
    element.dataset.pinHeight = String(size + (next.selected ? 14 : 11) - 3);
    element.style.zIndex = String(next.selected ? 10 : 1);
    scaleTargets.delete(element);
    root.render(<PinGraphic pin={next} />);
  };
  render(pin);
  element.addEventListener("click", (event) => {
    event.stopPropagation();
    // Markerのmousedown preventDefaultで検索欄がblurしないため明示的に閉じる
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    recordSearchHistory(pin.place);
    useAppStore.getState().openPlace(pin.place);
  });
  return {
    element,
    render,
    // 同期unmountの競合を避けて遅延する
    unmount: () => queueMicrotask(() => root.unmount()),
  };
}

export function MapPins({ map }: { map: maplibregl.Map }) {
  const searchResults = useAppStore((s) => s.searchResults);
  const selectedPlace = useAppStore((s) => s.selectedPlace);
  const elementsRef = useRef<HTMLElement[]>([]);

  // ズームでピンサイズを滑らかに変える（rAFで間引き、マーカー再生成なし）
  useEffect(() => {
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const scale = pinScaleForZoom(map.getZoom());
        for (const element of elementsRef.current) {
          applyPinScale(element, scale);
        }
      });
    };
    map.on("zoom", update);
    return () => {
      cancelAnimationFrame(raf);
      map.off("zoom", update);
    };
  }, [map]);

  const entriesRef = useRef(new Map<string, PinEntry>());

  // ピンはキーで差分同期する。選択が変わっても全ピンを作り直さない
  // （キーワード検索で最大100件出るため）。
  useEffect(() => {
    const entries = entriesRef.current;
    const pins = buildPins(searchResults, selectedPlace);
    const alive = new Set(pins.map((pin) => pin.key));
    for (const [key, entry] of entries) {
      if (!alive.has(key)) {
        entry.marker.remove();
        entry.unmount();
        entries.delete(key);
      }
    }
    for (const pin of pins) {
      const existing = entries.get(pin.key);
      if (existing !== undefined) {
        if (existing.selected !== pin.selected) {
          existing.selected = pin.selected;
          existing.render(pin);
          requestAnimationFrame(() =>
            applyPinScale(existing.element, pinScaleForZoom(map.getZoom())),
          );
        }
        continue;
      }
      const { element, render, unmount } = createPinElement(pin);
      try {
        const marker = new maplibregl.Marker({ element, anchor: "bottom" })
          .setLngLat([pin.place.lng, pin.place.lat])
          .addTo(map);
        entries.set(pin.key, {
          element,
          marker,
          selected: pin.selected,
          render,
          unmount,
        });
        // React描画後に現在ズームの倍率を当てる
        requestAnimationFrame(() =>
          applyPinScale(element, pinScaleForZoom(map.getZoom())),
        );
      } catch {
        // 壊れたピンは捨て、地図・アート・出典は止めない（部分障害隔離）
        unmount();
      }
    }
    elementsRef.current = [...entries.values()].map((entry) => entry.element);
  }, [map, searchResults, selectedPlace]);

  // アンマウント時に全マーカーを片付ける
  useEffect(() => {
    const entries = entriesRef.current;
    return () => {
      for (const entry of entries.values()) {
        entry.marker.remove();
        entry.unmount();
      }
      entries.clear();
      elementsRef.current = [];
    };
  }, []);

  return null;
}
