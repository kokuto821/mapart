import { History, MapPin, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAppStore } from "../app/store";
import {
  distanceMeters,
  fetchSearch,
  fetchSuggest,
  formatDistance,
  loadSearchHistory,
  type Place,
  recordSearchHistory,
  SEARCH_RESULT_LIMIT,
  SearchError,
  sortPlacesByDistance,
  type VocabularyPlace,
} from "../search/search";

type SearchStatus =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "suggest"; places: Place[]; vocabulary: VocabularyPlace[] }
  | { kind: "results"; places: Place[]; capped: boolean }
  | { kind: "zero" }
  | { kind: "error"; message: string };

/**
 * 上部固定の検索バー（OpenPOI）。
 * 入力中は /v1/suggest（250msデバウンス、進行中はabort）、Enter／
 * スマホキーボードの検索キー（enterKeyHint="search"）はform送信で
 * 地図中心まわりの /v1/search。IME変換確定のEnterでは検索しない。
 * 失敗はこの欄内の再試行つきエラーに閉じ込め、地図とアートは止めない（partial_failure_isolation）。
 */
export function SearchBar() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<SearchStatus>({ kind: "idle" });
  const [history, setHistory] = useState<Place[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressSuggestRef = useRef<string | null>(null);
  const lastActionRef = useRef<(() => void) | null>(null);
  const composingRef = useRef(false);
  const center = useAppStore((s) => s.center);

  const fail = (error: unknown, controller: AbortController) => {
    if (controller.signal.aborted) return;
    useAppStore.getState().setSearchResults([]);
    setStatus({
      kind: "error",
      message:
        error instanceof SearchError && error.status === 429
          ? "検索が混み合っています"
          : "検索できませんでした",
    });
  };

  /** 進行中リクエストを止めて新しい検索を始める（再試行用に記録）。 */
  const beginRequest = (retry: () => void): AbortController => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    lastActionRef.current = retry;
    setStatus({ kind: "loading" });
    return controller;
  };

  const runSuggest = (q: string) => {
    const controller = beginRequest(() => runSuggest(q));
    fetchSuggest(q, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        useAppStore.getState().setSearchResults(result.places);
        setStatus(
          result.places.length === 0 && result.vocabulary.length === 0
            ? { kind: "zero" }
            : { kind: "suggest", ...result },
        );
      })
      .catch((error: unknown) => fail(error, controller));
  };

  const runSearch = (q: string, around: [number, number]) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    suppressSuggestRef.current = q;
    const controller = beginRequest(() => runSearch(q, around));
    // 新規検索では古いピンを消す
    useAppStore.getState().setSearchResults([]);
    setOpen(true);
    fetchSearch(q, around, controller.signal)
      .then(({ places, capped }) => {
        if (controller.signal.aborted) return;
        useAppStore.getState().setSearchResults(places);
        setStatus(
          places.length === 0
            ? { kind: "zero" }
            : { kind: "results", places, capped },
        );
      })
      .catch((error: unknown) => fail(error, controller));
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: query/open の変化でのみ発火させる
  useEffect(() => {
    const q = query.trim();
    if (!open || q.length === 0) return;
    if (suppressSuggestRef.current === q) return;
    timerRef.current = setTimeout(() => runSuggest(q), 250);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [query, open]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const selectPlace = (place: Place) => {
    abortRef.current?.abort();
    setHistory(recordSearchHistory(place));
    setOpen(false);
    setStatus({ kind: "idle" });
    const store = useAppStore.getState();
    store.openPlace(place);
    store.requestMove({
      center: [place.lng, place.lat],
      zoom: Math.max(store.zoom, 15),
    });
  };

  const selectVocabulary = (vocab: VocabularyPlace) => {
    useAppStore.getState().requestMove({ center: vocab.center, zoom: 13 });
    setQuery(vocab.query);
    runSearch(vocab.query, vocab.center);
  };

  const listedPlaces = useMemo(
    () =>
      status.kind === "suggest" || status.kind === "results"
        ? sortPlacesByDistance(status.places, center)
        : [],
    [status, center],
  );
  const showHistory = open && query.trim().length === 0 && history.length > 0;
  const showPanel = open && (showHistory || status.kind !== "idle");

  const placeRow = (place: Place, keyPrefix: string) => (
    <li
      className="[content-visibility:auto] [contain-intrinsic-size:auto_3.5rem]"
      key={`${keyPrefix}-${place.name}-${place.address}-${place.lat}-${place.lng}`}
    >
      <button
        type="button"
        className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-neutral-50"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => selectPlace(place)}
      >
        {keyPrefix === "h" ? (
          <History className="size-4 shrink-0 text-neutral-400" aria-hidden />
        ) : (
          <MapPin className="size-4 shrink-0 text-neutral-400" aria-hidden />
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            {place.name}
          </span>
          <span className="block truncate text-xs text-neutral-500">
            {[place.category, place.address].filter(Boolean).join("・")}
          </span>
        </span>
        <span className="shrink-0 text-xs text-neutral-400">
          {formatDistance(distanceMeters(center, [place.lng, place.lat]))}
        </span>
      </button>
    </li>
  );

  return (
    <search
      className="absolute inset-x-3 top-3 z-[60] mx-auto block max-w-xl"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <form
        className="flex items-center gap-2 rounded-full bg-white/95 px-4 py-2.5 shadow-md backdrop-blur focus-within:ring-2 focus-within:ring-sky-500"
        onSubmit={(e) => {
          e.preventDefault();
          const q = query.trim();
          if (q) runSearch(q, useAppStore.getState().center);
        }}
      >
        <button
          type="submit"
          aria-label="検索する"
          className="shrink-0 rounded-full p-0.5 text-neutral-500"
        >
          <Search className="size-5" aria-hidden />
        </button>
        <input
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          value={query}
          placeholder="場所を検索"
          aria-label="場所を検索"
          className="w-full bg-transparent text-base outline-none placeholder:text-neutral-400"
          onChange={(e) => {
            abortRef.current?.abort();
            suppressSuggestRef.current = null;
            setQuery(e.target.value);
            setOpen(true);
            if (e.target.value.trim().length > 0) return;
            // 検索クリアでピンも選択も消す
            useAppStore.getState().setSearchResults([]);
            useAppStore.getState().setSelectedPlace(null);
            setStatus({ kind: "idle" });
          }}
          onFocus={() => {
            setHistory(loadSearchHistory());
            setOpen(true);
          }}
          onCompositionStart={() => {
            composingRef.current = true;
          }}
          onCompositionEnd={() => {
            composingRef.current = false;
          }}
          onKeyDown={(e) => {
            // IME変換確定のEnterで検索が走らないようにする。
            // 変換中でないEnter／スマホの検索キーはform送信に任せる。
            if (
              e.key === "Enter" &&
              (e.nativeEvent.isComposing || composingRef.current)
            ) {
              e.preventDefault();
            }
          }}
        />
      </form>
      {showPanel && (
        <div
          tabIndex={-1}
          className="mt-2 max-h-[60dvh] overflow-y-auto rounded-2xl bg-white/95 shadow-lg backdrop-blur outline-none"
        >
          {status.kind === "loading" && (
            <p className="px-4 py-3 text-sm text-neutral-500">検索中…</p>
          )}
          {status.kind === "zero" && (
            <p className="px-4 py-3 text-sm text-neutral-500">
              見つかりませんでした
            </p>
          )}
          {status.kind === "error" && (
            <div className="flex items-center justify-between px-4 py-3">
              <p role="alert" className="text-sm text-red-600">
                {status.message}
              </p>
              <button
                type="button"
                className="rounded-full bg-neutral-100 px-3 py-1 text-sm font-medium"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => lastActionRef.current?.()}
              >
                再試行
              </button>
            </div>
          )}
          {showHistory && status.kind === "idle" && (
            <>
              <p className="px-4 pt-3 pb-1 text-xs font-medium text-neutral-400">
                最近の検索
              </p>
              <ul>{history.map((place) => placeRow(place, "h"))}</ul>
            </>
          )}
          {status.kind === "suggest" &&
            status.vocabulary.map((vocab) => (
              <button
                key={`v-${vocab.prefecture}-${vocab.label}-${vocab.center[0]}-${vocab.center[1]}`}
                type="button"
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-neutral-50"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => selectVocabulary(vocab)}
              >
                <MapPin className="size-4 shrink-0 text-sky-600" aria-hidden />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">
                    {vocab.label}
                  </span>
                  <span className="block truncate text-xs text-neutral-500">
                    {[vocab.prefecture, "この周辺で探す"]
                      .filter(Boolean)
                      .join("・")}
                  </span>
                </span>
              </button>
            ))}
          {status.kind === "results" && (
            <p
              role="status"
              className="px-4 pt-3 pb-1 text-xs font-medium text-neutral-600"
            >
              {status.capped
                ? `${status.places.length}件（上限${SEARCH_RESULT_LIMIT}件まで表示）`
                : `${status.places.length}件`}
            </p>
          )}
          {(status.kind === "suggest" || status.kind === "results") && (
            <ul>{listedPlaces.map((place) => placeRow(place, "p"))}</ul>
          )}
          <p className="px-4 py-2 text-[10px] text-neutral-400">OpenPOI API</p>
        </div>
      )}
    </search>
  );
}
