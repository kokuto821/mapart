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
 * スマホキーボードの検索キー（enterKeyHint="search"）と検索アイコンは
 * どちらもform送信の共通ハンドラで地図中心まわりの /v1/search。
 * 変換中EnterをpreventDefaultで握りつぶすとAndroidの検索キーの送信自体が
 * 消えて「検索中…」で止まるため、変換確定で送信するかはIME側に任せる。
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
  const inputRef = useRef<HTMLInputElement | null>(null);
  const searchRef = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const submittedAtRef = useRef(0);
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

  // 結果パネルは外側タップで閉じる。送信後は入力欄からフォーカスが
  // 外れているため、onBlurだけでは閉じられない（地図・ピン等）。
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!searchRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  /**
   * キーワード検索の共通ハンドラ。検索アイコン（type="submit"）も
   * スマホキーボードの検索キーもform送信でここに来る。
   * アイコンタップ時はフォーカスが移ってキーボードが閉じるので、
   * キーボード送信でも入力欄からフォーカスを外して同じ挙動にする
   * （結果パネルは閉じない）。blurでIME確定が走っても、その後に
   * 検索を始めるので開始した検索がabortされることはない。
   */
  const submitSearch = () => {
    if (document.activeElement === inputRef.current) {
      inputRef.current?.blur();
    }
    // blurでIME確定が走った場合は確定後の文字列（DOM値）で検索する
    const q = (inputRef.current?.value ?? query).trim();
    if (!q) return;
    submittedAtRef.current = Date.now();
    runSearch(q, useAppStore.getState().center);
    // キーボードを閉じたまま結果パネルへフォーカスを移す
    // （外側タップでのblur閉じとTab順を保つ）。再タップで入力に戻っていたら奪わない。
    requestAnimationFrame(() => {
      if (document.activeElement !== inputRef.current) {
        panelRef.current?.focus({ preventScroll: true });
      }
    });
  };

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
      ref={searchRef}
      className="absolute inset-x-3 top-3 z-[60] mx-auto block max-w-xl"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <form
        className="flex items-center gap-2 rounded-full bg-white/95 px-4 py-2.5 shadow-md backdrop-blur focus-within:ring-2 focus-within:ring-sky-500"
        onSubmit={(e) => {
          e.preventDefault();
          submitSearch();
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
          ref={inputRef}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          value={query}
          placeholder="場所を検索"
          aria-label="場所を検索"
          className="w-full bg-transparent text-base outline-none placeholder:text-neutral-400"
          onChange={(e) => {
            // IME確定で同じ文字列が届いても、進行中の検索を止めない
            // （止めると再検索も走らず「検索中…」のままになる）。
            if (e.target.value === query) return;
            // 送信直後にIME確定が遅れて届いて文字列が変わった場合は、
            // 検索をabortしてサジェストに落とさず、確定後の文字列で検索し直す。
            // 入力欄にフォーカスがある通常の打ち直しは対象外。
            if (
              Date.now() - submittedAtRef.current < 1000 &&
              document.activeElement !== inputRef.current
            ) {
              const committed = e.target.value.trim();
              if (!committed) return;
              setQuery(e.target.value);
              submittedAtRef.current = Date.now();
              runSearch(committed, useAppStore.getState().center);
              return;
            }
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
        />
      </form>
      {showPanel && (
        <div
          ref={panelRef}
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
