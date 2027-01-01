import { useState } from "react";
import { IMPERIAL_PALACE, useAppStore } from "../app/store";
import { cloneTheme, DEFAULT_THEME } from "../art/theme";
import { DEFAULT_PHOTO } from "../photo/photo";

/** 端末内保存（mapart:名前空間）を全て消す。 */
export function deleteSavedData(): number {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith("mapart:")) keys.push(key);
    }
    for (const key of keys) localStorage.removeItem(key);
    return keys.length;
  } catch {
    return 0;
  }
}

export function SettingsPanel() {
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex flex-col gap-6 text-neutral-700">
      <section>
        <h2 className="text-sm font-semibold">プライバシー</h2>
        <p className="mt-2 text-sm leading-relaxed">
          MapArtはアカウントなしで動き、独自サーバーを持ちません。現在地・検索履歴・カスタムテーマはこの端末内にだけ保存され、外部へ送られるのは地図タイル（OpenFreeMap）、衛星写真（EOX）、航空写真（国土地理院）、場所検索（OpenPOI
          API）への表示に必要なリクエストだけです。解析ツールやエラー送信はありません。
        </p>
      </section>
      <section>
        <h2 className="text-sm font-semibold">保存データ</h2>
        <p className="mt-2 text-sm">
          前回の表示位置、テーマ、検索履歴などの端末内保存を削除します。
        </p>
        <button
          type="button"
          onClick={() => {
            if (!confirming) {
              setConfirming(true);
              return;
            }
            const n = deleteSavedData();
            // ライブ状態も初期化し、削除した位置・テーマが再保存されないようにする
            useAppStore.setState({
              theme: cloneTheme(DEFAULT_THEME),
              photo: { ...DEFAULT_PHOTO },
              selectedPlace: null,
              searchResults: [],
              placeName: null,
              boundaryVisible: false,
            });
            useAppStore.getState().requestMove({
              center: [...IMPERIAL_PALACE],
              zoom: 14,
              bearing: 0,
              pitch: 0,
            });
            window.history.replaceState(null, "", window.location.pathname);
            setConfirming(false);
            setMessage(`保存データを削除しました（${n}件）`);
          }}
          className="mt-3 rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-600"
        >
          {confirming ? "本当に削除する" : "保存データを削除"}
        </button>
        {message && (
          <p role="status" className="mt-2 text-xs text-neutral-500">
            {message}
          </p>
        )}
      </section>
      <section>
        <h2 className="text-sm font-semibold">出典・About</h2>
        <ul className="mt-2 space-y-1 text-xs leading-relaxed text-neutral-600">
          <li>地図: © OpenStreetMap contributors / OpenFreeMap</li>
          <li>
            衛星: EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH
            (Contains modified Copernicus Sentinel data 2016) CC BY 4.0
          </li>
          <li>航空写真: 出典：国土地理院（地理院タイル）</li>
          <li>検索: OpenPOI API</li>
          <li>スペクトル指数の定義: Awesome Spectral Indices</li>
        </ul>
        <p className="mt-3 text-sm">
          MapArt — 地図をアートにする、日本専用の地図アートアプリです。
        </p>
      </section>
    </div>
  );
}
