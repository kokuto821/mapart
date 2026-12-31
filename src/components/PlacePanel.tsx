import { ExternalLink, Palette } from "lucide-react";
import { useAppStore } from "../app/store";

/**
 * 場所詳細シート。主ボタン「この場所でアートを作る」で
 * 中心・ズーム・選択場所を保ったままアートシートへ渡す。
 * 出典（licenses/attributions）は保存条件のため必ず表示する。
 */
export function PlacePanel() {
  const place = useAppStore((s) => s.selectedPlace);
  if (!place) {
    return <p className="text-neutral-500">場所が選択されていません。</p>;
  }
  const makeArt = () => useAppStore.getState().makeArtAtSelectedPlace();
  const website = /^https?:\/\//.test(place.website) ? place.website : "";
  return (
    <div className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-semibold">{place.name}</h2>
        {place.category && (
          <p className="text-xs text-neutral-500">{place.category}</p>
        )}
      </div>
      {place.address && <p className="text-sm">{place.address}</p>}
      <p className="text-xs text-neutral-500">
        {place.lat.toFixed(5)}, {place.lng.toFixed(5)}
      </p>
      {website && (
        <a
          href={website}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-sm text-sky-700 underline"
        >
          ウェブサイト
          <ExternalLink className="size-3.5" aria-hidden />
        </a>
      )}
      <button
        type="button"
        onClick={makeArt}
        className="mt-2 flex items-center justify-center gap-2 rounded-full bg-sky-600 px-4 py-3 text-base font-semibold text-white shadow-sm"
      >
        <Palette className="size-5" aria-hidden />
        この場所でアートを作る
      </button>
      {(place.attributions.length > 0 || place.licenses.length > 0) && (
        <p className="text-[11px] leading-relaxed text-neutral-400">
          OpenPOI API
          {place.attributions.length > 0 &&
            ` / ${place.attributions.join(", ")}`}
          {place.licenses.length > 0 && `（${place.licenses.join(", ")}）`}
        </p>
      )}
    </div>
  );
}
