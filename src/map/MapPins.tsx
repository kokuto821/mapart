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
import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { useAppStore } from "../app/store";
import { buildPins, type PinIconKey } from "../search/pins";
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
export function MapPins({ map }: { map: maplibregl.Map }) {
  const searchResults = useAppStore((s) => s.searchResults);
  const selectedPlace = useAppStore((s) => s.selectedPlace);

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
          {pin.selected && (
            <span className="absolute top-full left-1/2 mt-0.5 max-w-40 -translate-x-1/2 truncate rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-bold text-neutral-800 shadow">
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
      } catch {
        // 壊れたピンは捨て、地図・アート・出典は止めない（部分障害隔離）
        queueMicrotask(() => root.unmount());
      }
    }
    return () => {
      for (const { marker, unmount } of markers) {
        marker.remove();
        unmount();
      }
    };
  }, [map, searchResults, selectedPlace]);

  return null;
}
