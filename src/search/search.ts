export interface Place {
  name: string;
  category: string;
  address: string;
  prefecture: string;
  city: string;
  lat: number;
  lng: number;
  website: string;
  licenses: string[];
  attributions: string[];
  source: string;
}

export interface VocabularyPlace {
  label: string;
  query: string;
  prefecture: string;
  city: string;
  center: [number, number];
  count: number;
}

export interface SearchResult {
  places: Place[];
  /** 上限まで返ってきて、まだ候補があるかもしれないとき true */
  capped: boolean;
}

export interface SuggestResult {
  places: Place[];
  vocabulary: VocabularyPlace[];
}

export class SearchError extends Error {
  readonly kind: "http" | "network";
  readonly status?: number;

  constructor(
    kind: "http" | "network",
    message: string,
    options?: { status?: number; cause?: unknown },
  ) {
    super(
      message,
      options?.cause !== undefined ? { cause: options.cause } : undefined,
    );
    this.name = "SearchError";
    this.kind = kind;
    if (options?.status !== undefined) {
      this.status = options.status;
    }
  }
}

const OPENPOI_BASE_URL = "https://api.openpoiapi.com";
const SUGGEST_LIMIT = 8;
/** キーワード検索の表示上限（OpenPOI /v1/search 自体は200件まで）。多すぎないよう100件。 */
export const SEARCH_RESULT_LIMIT = 100;
const SEARCH_HISTORY_KEY = "mapart:search-history";
const MAX_SEARCH_HISTORY = 20;
const EARTH_RADIUS_METERS = 6_371_000;
const DEG_TO_RAD = Math.PI / 180;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function isValidLat(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= -90 &&
    value <= 90
  );
}

function isValidLng(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= -180 &&
    value <= 180
  );
}

function parsePlace(raw: unknown): Place | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.name !== "string" || raw.name.trim() === "") return null;
  if (!isValidLat(raw.lat) || !isValidLng(raw.lng)) return null;

  return {
    name: raw.name,
    category: asString(raw.category),
    address: asString(raw.address),
    prefecture: asString(raw.prefecture),
    city: asString(raw.city),
    lat: raw.lat,
    lng: raw.lng,
    website: asString(raw.website),
    licenses: asStringArray(raw.licenses),
    attributions: asStringArray(raw.attributions),
    source: asString(raw.source),
  };
}

function parseVocabularyPlace(raw: unknown): VocabularyPlace | null {
  if (!isRecord(raw)) return null;
  if (raw.type !== undefined && raw.type !== "place") return null;
  if (typeof raw.label !== "string" || raw.label.trim() === "") return null;
  if (!Array.isArray(raw.center) || raw.center.length !== 2) return null;

  const lng = raw.center[0];
  const lat = raw.center[1];
  if (!isValidLng(lng) || !isValidLat(lat)) return null;

  const query =
    typeof raw.query === "string" && raw.query.trim() !== ""
      ? raw.query
      : raw.label;
  const count =
    typeof raw.count === "number" &&
    Number.isFinite(raw.count) &&
    raw.count >= 0
      ? raw.count
      : 0;

  return {
    label: raw.label,
    query,
    prefecture: asString(raw.prefecture),
    city: asString(raw.city),
    center: [lng, lat],
    count,
  };
}

function isAbortError(error: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

async function fetchJson(url: string, signal?: AbortSignal): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, signal !== undefined ? { signal } : undefined);
  } catch (error) {
    if (isAbortError(error, signal)) {
      throw error;
    }
    throw new SearchError("network", "OpenPOI network request failed", {
      cause: error,
    });
  }

  if (!response.ok) {
    throw new SearchError(
      "http",
      `OpenPOI request failed with status ${response.status}`,
      { status: response.status },
    );
  }

  try {
    return await response.json();
  } catch (error) {
    if (isAbortError(error, signal)) {
      throw error;
    }
    throw new SearchError("network", "OpenPOI response parse failed", {
      cause: error,
    });
  }
}

export async function fetchSuggest(
  query: string,
  signal?: AbortSignal,
): Promise<SuggestResult> {
  const trimmed = query.trim();
  if (trimmed === "") {
    return { places: [], vocabulary: [] };
  }

  const url = `${OPENPOI_BASE_URL}/v1/suggest?q=${encodeURIComponent(trimmed)}&limit=${SUGGEST_LIMIT}`;
  const data = await fetchJson(url, signal);

  if (!isRecord(data)) {
    return { places: [], vocabulary: [] };
  }

  const rawSuggestions = Array.isArray(data.suggestions)
    ? data.suggestions
    : [];
  const rawVocabulary = Array.isArray(data.vocabulary) ? data.vocabulary : [];

  const places = dedupePlaces(
    rawSuggestions
      .map((entry) => parsePlace(entry))
      .filter((place): place is Place => place !== null),
  );
  const vocabulary = rawVocabulary
    .map((entry) => parseVocabularyPlace(entry))
    .filter((item): item is VocabularyPlace => item !== null);

  return { places, vocabulary };
}

export async function fetchSearch(
  query: string,
  center: [number, number],
  signal?: AbortSignal,
): Promise<SearchResult> {
  const trimmed = query.trim();
  if (trimmed === "") {
    return { places: [], capped: false };
  }

  const url = `${OPENPOI_BASE_URL}/v1/search?q=${encodeURIComponent(trimmed)}&limit=${SEARCH_RESULT_LIMIT}&center=${center[0]},${center[1]}`;
  const data = await fetchJson(url, signal);

  if (!isRecord(data) || !Array.isArray(data.results)) {
    return { places: [], capped: false };
  }

  const capped = data.results.length >= SEARCH_RESULT_LIMIT;
  const places = dedupePlaces(
    data.results
      .slice(0, SEARCH_RESULT_LIMIT)
      .map((entry) => parsePlace(entry))
      .filter((place): place is Place => place !== null),
  );

  return { places: sortPlacesByDistance(places, center), capped };
}

/** [lng, lat] 順の2点間のハバーサイン距離（メートル）を返す。 */
export function distanceMeters(
  a: [number, number],
  b: [number, number],
): number {
  const [lng1, lat1] = a;
  const [lng2, lat2] = b;
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLng = (lng2 - lng1) * DEG_TO_RAD;
  const radLat1 = lat1 * DEG_TO_RAD;
  const radLat2 = lat2 * DEG_TO_RAD;

  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLng = Math.sin(dLng / 2);
  const h =
    sinHalfLat * sinHalfLat +
    Math.cos(radLat1) * Math.cos(radLat2) * sinHalfLng * sinHalfLng;
  const clampedH = Math.min(1, Math.max(0, h));

  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(clampedH));
}

/** 中心座標 [lng, lat] からの距離昇順で新しい配列を返す。 */
export function sortPlacesByDistance(
  places: Place[],
  center: [number, number],
): Place[] {
  return places
    .map((place) => ({
      place,
      distance: distanceMeters(center, [place.lng, place.lat]),
    }))
    .sort((a, b) => a.distance - b.distance)
    .map((entry) => entry.place);
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) {
    return "0m";
  }
  const roundedMeters = Math.round(meters);
  if (roundedMeters < 1000) {
    return `${roundedMeters}m`;
  }
  return `${(roundedMeters / 1000).toFixed(1)}km`;
}

/** 同じ場所（名前＋座標）の重複を取り除く。ピン側の重複排除と件数を揃える。 */
function dedupePlaces(places: Place[]): Place[] {
  const seen = new Set<string>();
  return places.filter((place) => {
    const key = `${place.name}@${place.lat},${place.lng}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function isSamePlace(a: Place, b: Place): boolean {
  return a.name === b.name && a.lat === b.lat && a.lng === b.lng;
}

export function loadSearchHistory(): Place[] {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
    if (raw === null) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry) => parsePlace(entry))
      .filter((place): place is Place => place !== null)
      .slice(0, MAX_SEARCH_HISTORY);
  } catch {
    return [];
  }
}

export function recordSearchHistory(place: Place): Place[] {
  const existing = loadSearchHistory();
  const normalized = parsePlace(place);
  if (normalized === null) {
    return existing;
  }

  const next = [
    normalized,
    ...existing.filter((item) => !isSamePlace(item, normalized)),
  ].slice(0, MAX_SEARCH_HISTORY);

  try {
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // 容量超過・プライベートモード等では保存を諦める
  }

  return next;
}
