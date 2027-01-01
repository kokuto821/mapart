import { BookOpen, Palette, ShieldCheck, Trash2 } from "lucide-react";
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

const CARDS = [
  {
    id: "privacy",
    label: "プライバシー",
    summary: "端末内だけ",
    Icon: ShieldCheck,
  },
  { id: "data", label: "保存データ", summary: "削除できる", Icon: Trash2 },
  {
    id: "about",
    label: "出典・About",
    summary: "データの出典",
    Icon: BookOpen,
  },
] as const;

type CardId = (typeof CARDS)[number]["id"];

const SOURCES = [
  "© OpenStreetMap contributors / OpenFreeMap",
  "EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016) CC BY 4.0",
  "出典：国土地理院（地理院タイル）",
  "OpenPOI API",
  "Awesome Spectral Indices",
];

export function SettingsPanel() {
  const [active, setActive] = useState<CardId>("privacy");
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="text-neutral-700">
      <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 py-1">
        {CARDS.map(({ id, label, summary, Icon }) => (
          <button
            key={id}
            type="button"
            aria-label={label}
            aria-pressed={active === id}
            onClick={() => setActive(id)}
            className={`flex w-28 shrink-0 snap-start flex-col items-center gap-1 rounded-2xl px-3 py-3 text-center transition-colors ${
              active === id
                ? "bg-sky-600 text-white"
                : "border border-neutral-300 text-neutral-600"
            }`}
          >
            <Icon className="size-7" aria-hidden />
            <span className="text-xs font-semibold">{label}</span>
            <span
              className={`text-[10px] ${active === id ? "text-white" : "text-neutral-600"}`}
            >
              {summary}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-4">
        {active === "privacy" && (
          <p className="text-sm leading-relaxed">
            MapArtはアカウントなしで動き、独自サーバーを持ちません。現在地・検索履歴・カスタムテーマはこの端末内にだけ保存され、外部へ送られるのは地図タイル（OpenFreeMap）、衛星写真（EOX）、航空写真（国土地理院）、場所検索（OpenPOI
            API）への表示に必要なリクエストだけです。解析ツールやエラー送信はありません。
          </p>
        )}
        {active === "data" && (
          <div>
            <p className="text-sm">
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
          </div>
        )}
        {active === "about" && (
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Palette className="size-5 shrink-0 text-sky-600" aria-hidden />
              MapArt — 地図をアートにする、日本専用の地図アートアプリです。
            </p>
            <ul className="mt-3 space-y-1 text-xs leading-relaxed text-neutral-600">
              {SOURCES.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
