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
import { buildPins, type PinIconKey, pinScaleForZoom } from "../search/pins";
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
/** ピン要素へズーム倍率を当てる（マーカーは作り直さない）。 */
function applyPinScale(element: HTMLElement, scale: number): void {
  const graphic = element.querySelector<HTMLElement>(
    '[data-testid="map-pin-graphic"]',
  );
  if (graphic !== null) {
    graphic.style.transform = `scale(${scale})`;
  }
  // 名前ラベルは倍率に追随させず、縮んだピンの先のすぐ下へ置く（読みやすさ維持）
  const label = element.querySelector<HTMLElement>(
    '[data-testid="map-pin-label"]',
  );
  const baseHeight = Number(element.dataset.pinHeight ?? 0);
  if (label !== null && baseHeight > 0) {
    label.style.top = `${baseHeight * scale + 2}px`;
  }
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

  useEffect(() => {
    const pins = buildPins(searchResults, selectedPlace);
    const markers: { marker: maplibregl.Marker; unmount: () => void }[] = [];
    for (const pin of pins) {
      const Icon = PIN_ICONS[pin.style.icon];
      const size = pin.selected ? 56 : 44;
      const element = document.createElement("button");
      element.type = "button";
      element.setAttribute(
        "aria-label",
        pin.selected
          ? `${pin.place.name}のピン（選択中）`
          : `${pin.place.name}のピン`,
      );
      element.setAttribute("aria-pressed", String(pin.selected));
      element.className =
        "rounded-full outline-none focus-visible:ring-4 focus-visible:ring-sky-400";
      element.dataset.testid = pin.selected ? "map-pin-selected" : "map-pin";
      // 等倍時のピン全高（丸＋三角−重なり）。ラベル位置計算用
      element.dataset.pinHeight = String(size + (pin.selected ? 14 : 11) - 3);
      element.style.cssText = [
        "background:none",
        "border:none",
        "padding:0",
        "cursor:pointer",
        `z-index:${pin.selected ? 10 : 1}`,
        "filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))",
      ].join(";");
      const root = createRoot(element);
      root.render(
        <span className="relative flex flex-col items-center">
          <span
            data-testid="map-pin-graphic"
            className="flex flex-col items-center"
            style={{ transformOrigin: "50% 100%", willChange: "transform" }}
          >
            <span
              className="flex items-center justify-center rounded-full border-[3px] border-white text-white"
              style={{
                width: size,
                height: size,
                backgroundColor: pin.style.color,
              }}
            >
              <Icon
                size={pin.selected ? 28 : 21}
                strokeWidth={2.2}
                aria-hidden
              />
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
        </span>,
      );
      element.addEventListener("click", (event) => {
        event.stopPropagation();
        // Markerのmousedown preventDefaultで検索欄がblurしないため明示的に閉じる
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        recordSearchHistory(pin.place);
        useAppStore.getState().openPlace(pin.place);
      });
      try {
        const marker = new maplibregl.Marker({ element, anchor: "bottom" })
          .setLngLat([pin.place.lng, pin.place.lat])
          .addTo(map);
        markers.push({
          marker,
          // 同期unmountの競合を避けて遅延する
          unmount: () => queueMicrotask(() => root.unmount()),
        });
        elementsRef.current.push(element);
        // React描画後に現在ズームの倍率を当てる
        requestAnimationFrame(() =>
          applyPinScale(element, pinScaleForZoom(map.getZoom())),
        );
      } catch {
        // 壊れたピンは捨て、地図・アート・出典は止めない（部分障害隔離）
        queueMicrotask(() => root.unmount());
      }
    }
    return () => {
      elementsRef.current = [];
      for (const { marker, unmount } of markers) {
        marker.remove();
        unmount();
      }
    };
  }, [map, searchResults, selectedPlace]);

  return null;
}
