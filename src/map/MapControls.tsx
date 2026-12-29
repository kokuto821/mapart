import { Compass, LocateFixed } from "lucide-react";
import { useState } from "react";
import { useAppStore } from "../app/store";

/**
 * 地図右上の浮動ボタン（検索バーの下）: 方位磁石（上）と現在地（下）。
 * フッター・出典iアイコンに干渉しない位置に置き、シート（z-50）より下。
 * 現在地取得はボタン押下時のみ（起動時の自動取得は Phase 3）。
 * 拒否・失敗は小さなエラー表示だけで、他の機能は止めない（部分障害隔離）。
 */
export function MapControls() {
  const bearing = useAppStore((s) => s.bearing);
  const requestMove = useAppStore((s) => s.requestMove);
  const [error, setError] = useState<string | null>(null);

  const goToCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError("現在地を取得できませんでした");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setError(null);
        requestMove({
          center: [pos.coords.longitude, pos.coords.latitude],
          zoom: Math.max(useAppStore.getState().zoom, 15),
        });
      },
      () => setError("現在地を取得できませんでした"),
      { timeout: 10000 },
    );
  };

  return (
    <div className="absolute top-20 right-3 z-40 flex flex-col items-end gap-2">
      {error && (
        <p
          role="alert"
          className="rounded bg-white/90 px-2 py-1 text-[11px] text-neutral-700 shadow-sm backdrop-blur"
        >
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={() => requestMove({ bearing: 0, pitch: 0 })}
        aria-label="北向きにリセット"
        className="flex size-11 items-center justify-center rounded-full bg-white/95 text-neutral-700 shadow-md backdrop-blur"
      >
        <span
          data-testid="compass-needle"
          style={{ transform: `rotate(${-bearing}deg)` }}
          className="flex"
        >
          <Compass className="size-6" aria-hidden />
        </span>
      </button>
      <button
        type="button"
        onClick={goToCurrentLocation}
        aria-label="現在地へ移動"
        className="flex size-11 items-center justify-center rounded-full bg-white/95 text-neutral-700 shadow-md backdrop-blur"
      >
        <LocateFixed className="size-6" aria-hidden />
      </button>
    </div>
  );
}
