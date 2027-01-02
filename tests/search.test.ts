import { HttpResponse, http } from "msw";
import { setupServer } from "msw/node";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  distanceMeters,
  fetchSearch,
  fetchSuggest,
  formatDistance,
  loadSearchHistory,
  type Place,
  recordSearchHistory,
  SearchError,
  sortPlacesByDistance,
} from "../src/search/search";
import {
  OPENPOI_SEARCH_URL,
  OPENPOI_SUGGEST_URL,
  openPoiHandlers,
} from "./mocks/openpoi";

const server = setupServer(...openPoiHandlers);

const TOKYO_CENTER: [number, number] = [139.7528, 35.6852];

function makePlace(overrides: Partial<Place> = {}): Place {
  return {
    name: "東京駅",
    category: "station",
    address: "東京都千代田区丸の内1丁目",
    prefecture: "東京都",
    city: "千代田区",
    lat: 35.6812,
    lng: 139.7671,
    website: "https://example.com/tokyo",
    licenses: ["CC BY 4.0"],
    attributions: ["テスト出典"],
    source: "overture",
    ...overrides,
  };
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
  vi.restoreAllMocks();
});

afterAll(() => {
  server.close();
});

describe("サジェスト検索［正常系］", () => {
  it("有効なクエリを渡すとき、候補とボキャブラリが正規化されて返る", async () => {
    const capturedUrls: URL[] = [];
    server.use(
      http.get(OPENPOI_SUGGEST_URL, ({ request }) => {
        capturedUrls.push(new URL(request.url));
        return undefined;
      }),
    );

    const result = await fetchSuggest("真鶴");

    expect(capturedUrls[0]?.searchParams.get("q")).toBe("真鶴");
    expect(capturedUrls[0]?.searchParams.get("limit")).toBe("8");
    expect(result.places).toHaveLength(2);
    expect(result.places[0]).toEqual({
      name: "真鶴",
      category: "restaurant",
      address: "埼玉県川口市並木2-1-1",
      prefecture: "埼玉県",
      city: "川口市",
      lat: 35.79,
      lng: 139.74,
      website: "",
      licenses: ["CC BY 2.1 JP"],
      attributions: ["川口市オープンデータ"],
      source: "jff",
    });
    expect(result.vocabulary).toEqual([
      {
        label: "真鶴町",
        query: "真鶴町",
        prefecture: "神奈川県",
        city: "真鶴町",
        center: [139.13933, 35.15581],
        count: 19,
      },
    ]);
  });

  it("0件クエリを渡すとき、候補とボキャブラリが空配列になる", async () => {
    const result = await fetchSuggest("__zero__");
    expect(result).toEqual({ places: [], vocabulary: [] });
  });

  it("空文字または空白のみのクエリを渡すとき、fetchせず空の結果になる", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    expect(await fetchSuggest("")).toEqual({ places: [], vocabulary: [] });
    expect(await fetchSuggest("   \t\n  ")).toEqual({
      places: [],
      vocabulary: [],
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("サジェスト検索［異常系］", () => {
  it("429レスポンスを受けるとき、kindがhttpかつstatusが429のSearchErrorになる", async () => {
    await expect(fetchSuggest("__429__")).rejects.toMatchObject({
      name: "SearchError",
      kind: "http",
      status: 429,
    });
    try {
      await fetchSuggest("__429__");
    } catch (error) {
      expect(error).toBeInstanceOf(SearchError);
    }
  });

  it("ネットワーク障害が発生するとき、kindがnetworkのSearchErrorになる", async () => {
    try {
      await fetchSuggest("__network__");
      expect.unreachable("SearchError が送出されるべき");
    } catch (error) {
      expect(error).toBeInstanceOf(SearchError);
      expect((error as SearchError).kind).toBe("network");
      expect((error as SearchError).status).toBeUndefined();
    }
  });

  it("AbortSignalで中断するとき、SearchErrorに包まれずAbortErrorのまま送出される", async () => {
    const controller = new AbortController();
    controller.abort();

    try {
      await fetchSuggest("真鶴", controller.signal);
      expect.unreachable("AbortError が送出されるべき");
    } catch (error) {
      expect(error).not.toBeInstanceOf(SearchError);
      expect((error as Error).name).toBe("AbortError");
    }
  });

  it("不正な候補やボキャブラリが混ざるとき、不正要素は除外され欠損した任意項目は既定値になる", async () => {
    server.use(
      http.get(OPENPOI_SUGGEST_URL, () =>
        HttpResponse.json({
          count: 6,
          scope: "nationwide",
          suggestions: [
            { name: "", lat: 35.68, lng: 139.76 },
            { name: "緯度範囲外", lat: 91, lng: 139.76 },
            { name: "経度範囲外", lat: 35.68, lng: -181 },
            { name: "座標NaN", lat: "35.68", lng: 139.76 },
            null,
            {
              name: "最小構成スポット",
              lat: 35.68,
              lng: 139.76,
              licenses: "not-an-array",
              attributions: { invalid: true },
            },
          ],
          vocabulary: [
            { type: "place", label: "", query: "無名", center: [139.1, 35.1] },
            {
              type: "place",
              label: "座標不正",
              query: "座標不正",
              center: [200, 35.1],
            },
            {
              type: "category",
              label: "カテゴリ",
              query: "restaurant",
              center: [139.1, 35.1],
            },
            {
              type: "place",
              label: "最小地名",
              center: [139.13933, 35.15581],
            },
          ],
        }),
      ),
    );

    const result = await fetchSuggest("検証");

    expect(result.places).toEqual([
      {
        name: "最小構成スポット",
        category: "",
        address: "",
        prefecture: "",
        city: "",
        lat: 35.68,
        lng: 139.76,
        website: "",
        licenses: [],
        attributions: [],
        source: "",
      },
    ]);
    expect(result.vocabulary).toEqual([
      {
        label: "最小地名",
        query: "最小地名",
        prefecture: "",
        city: "",
        center: [139.13933, 35.15581],
        count: 0,
      },
    ]);
  });
});

describe("スポット検索［正常系］", () => {
  it("有効なクエリと中心座標を渡すとき、center付きで取得され距離昇順になる", async () => {
    const capturedUrls: URL[] = [];
    server.use(
      http.get(OPENPOI_SEARCH_URL, ({ request }) => {
        capturedUrls.push(new URL(request.url));
        return undefined;
      }),
    );

    const { places } = await fetchSearch("ラーメン", TOKYO_CENTER);

    expect(capturedUrls[0]?.searchParams.get("q")).toBe("ラーメン");
    expect(capturedUrls[0]?.searchParams.get("limit")).toBe("200");
    expect(capturedUrls[0]?.searchParams.get("center")).toBe(
      "139.7528,35.6852",
    );

    expect(places.map((p) => p.name)).toEqual([
      "丸の内ラーメン",
      "新宿ラーメン",
      "世田谷ラーメン",
    ]);
    expect(places[0]).toEqual({
      name: "丸の内ラーメン",
      category: "restaurant",
      address: "東京都千代田区丸の内1-1-1",
      prefecture: "東京都",
      city: "千代田区",
      lat: 35.6812,
      lng: 139.7671,
      website: "https://example.com/marunouchi-ramen",
      licenses: ["CC BY 4.0"],
      attributions: ["東京都オープンデータ"],
      source: "jff",
    });
  });

  it("候補が多いとき、API上限の200件すべてが距離昇順で返る", async () => {
    server.use(
      http.get(OPENPOI_SEARCH_URL, () =>
        HttpResponse.json({
          count: 200,
          scope: "view",
          results: Array.from({ length: 200 }, (_, i) => ({
            name: `候補${i}`,
            lat: 35.6852 + (200 - i) * 0.001,
            lng: 139.7528,
            licenses: ["CC BY 4.0"],
            attributions: ["テスト出典"],
          })),
        }),
      ),
    );
    const { places, capped } = await fetchSearch("カフェ", TOKYO_CENTER);
    expect(capped).toBe(true);
    expect(places).toHaveLength(200);
    expect(places[0]?.name).toBe("候補199");
    expect(places[199]?.name).toBe("候補0");
  });

  it("0件クエリを渡すとき、空配列になる", async () => {
    expect(await fetchSearch("__zero__", TOKYO_CENTER)).toEqual({
      places: [],
      capped: false,
    });
  });

  it("空文字または空白のみのクエリを渡すとき、fetchせず空配列になる", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    expect(await fetchSearch("", TOKYO_CENTER)).toEqual({
      places: [],
      capped: false,
    });
    expect(await fetchSearch("   ", TOKYO_CENTER)).toEqual({
      places: [],
      capped: false,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("スポット検索［異常系］", () => {
  it("429レスポンスを受けるとき、kindがhttpかつstatusが429のSearchErrorになる", async () => {
    try {
      await fetchSearch("__429__", TOKYO_CENTER);
      expect.unreachable("SearchError が送出されるべき");
    } catch (error) {
      expect(error).toBeInstanceOf(SearchError);
      expect((error as SearchError).kind).toBe("http");
      expect((error as SearchError).status).toBe(429);
    }
  });

  it("ネットワーク障害が発生するとき、kindがnetworkのSearchErrorになる", async () => {
    try {
      await fetchSearch("__network__", TOKYO_CENTER);
      expect.unreachable("SearchError が送出されるべき");
    } catch (error) {
      expect(error).toBeInstanceOf(SearchError);
      expect((error as SearchError).kind).toBe("network");
    }
  });

  it("AbortSignalで中断するとき、SearchErrorに包まれずAbortErrorのまま送出される", async () => {
    const controller = new AbortController();
    controller.abort();

    try {
      await fetchSearch("ラーメン", TOKYO_CENTER, controller.signal);
      expect.unreachable("AbortError が送出されるべき");
    } catch (error) {
      expect(error).not.toBeInstanceOf(SearchError);
      expect((error as Error).name).toBe("AbortError");
    }
  });

  it("不正なスポット要素が混ざるとき、壊れた要素は除外され欠損項目は既定値になる", async () => {
    server.use(
      http.get(OPENPOI_SEARCH_URL, () =>
        HttpResponse.json({
          count: 4,
          scope: "view",
          results: [
            { lat: 35.68, lng: 139.75 },
            { name: "無限大緯度", lat: Number.POSITIVE_INFINITY, lng: 139.75 },
            { name: "経度超過", lat: 35.68, lng: 180.1 },
            {
              name: "正常ラーメン",
              lat: 35.685,
              lng: 139.753,
              licenses: null,
              attributions: 123,
            },
          ],
        }),
      ),
    );

    const { places } = await fetchSearch("ラーメン", TOKYO_CENTER);

    expect(places).toEqual([
      {
        name: "正常ラーメン",
        category: "",
        address: "",
        prefecture: "",
        city: "",
        lat: 35.685,
        lng: 139.753,
        website: "",
        licenses: [],
        attributions: [],
        source: "",
      },
    ]);
  });
});

describe("距離計算と並び替え［正常系］", () => {
  it("同じ座標同士の距離を計算するとき、0になる", () => {
    expect(distanceMeters(TOKYO_CENTER, TOKYO_CENTER)).toBe(0);
  });

  it("既知の2点間の距離を計算するとき、lng・lat順のハバーサイン距離になる", () => {
    // 緯度1度分の南北距離は約111.195km
    const oneDegLat = distanceMeters([139.75, 35.0], [139.75, 36.0]);
    expect(oneDegLat).toBeGreaterThan(111_000);
    expect(oneDegLat).toBeLessThan(111_400);

    // 東京駅 [139.7671, 35.6812] から 新宿駅 [139.7006, 35.6896] は約6.1km
    const tokyoToShinjuku = distanceMeters(
      [139.7671, 35.6812],
      [139.7006, 35.6896],
    );
    expect(tokyoToShinjuku).toBeGreaterThan(5_900);
    expect(tokyoToShinjuku).toBeLessThan(6_300);
  });

  it("距離順に並び替えるとき、元の配列を変更せず昇順の新しい配列になる", () => {
    const far = makePlace({ name: "遠い", lat: 35.64, lng: 139.63 });
    const near = makePlace({ name: "近い", lat: 35.685, lng: 139.753 });
    const mid = makePlace({ name: "中間", lat: 35.6896, lng: 139.7006 });
    const original = [far, near, mid];

    const sorted = sortPlacesByDistance(original, TOKYO_CENTER);

    expect(sorted).not.toBe(original);
    expect(original.map((p) => p.name)).toEqual(["遠い", "近い", "中間"]);
    expect(sorted.map((p) => p.name)).toEqual(["近い", "中間", "遠い"]);
  });

  it("1000m未満の距離を整形するとき、整数m表記になる", () => {
    expect(formatDistance(0)).toBe("0m");
    expect(formatDistance(850)).toBe("850m");
    expect(formatDistance(850.4)).toBe("850m");
    expect(formatDistance(999)).toBe("999m");
  });

  it("1000m以上の距離を整形するとき、小数1桁km表記になる", () => {
    expect(formatDistance(999.6)).toBe("1.0km");
    expect(formatDistance(1000)).toBe("1.0km");
    expect(formatDistance(1200)).toBe("1.2km");
    expect(formatDistance(12_345)).toBe("12.3km");
  });
});

describe("距離計算と並び替え［異常系］", () => {
  it("負数や非有限数の距離を整形するとき、0mになる", () => {
    expect(formatDistance(-10)).toBe("0m");
    expect(formatDistance(Number.NaN)).toBe("0m");
    expect(formatDistance(Number.POSITIVE_INFINITY)).toBe("0m");
  });
});

describe("検索履歴［正常系］", () => {
  it("スポットを記録するとき、licensesとattributionsを含めて読み戻せる", () => {
    const place = makePlace({
      name: "真鶴港食堂",
      lat: 35.1562,
      lng: 139.1411,
      licenses: ["CDLA-Permissive-2.0"],
      attributions: ["Overture Maps Foundation, overturemaps.org"],
    });

    const recorded = recordSearchHistory(place);
    const loaded = loadSearchHistory();

    expect(recorded).toEqual([place]);
    expect(loaded).toEqual([place]);
  });

  it("同じname・lat・lngのスポットを再記録するとき、重複排除されて先頭へ移動する", () => {
    const a = makePlace({ name: "スポットA", lat: 35.68, lng: 139.75 });
    const b = makePlace({ name: "スポットB", lat: 35.69, lng: 139.76 });
    const aUpdated = makePlace({
      name: "スポットA",
      lat: 35.68,
      lng: 139.75,
      address: "更新後住所",
    });

    recordSearchHistory(a);
    recordSearchHistory(b);
    const after = recordSearchHistory(aUpdated);

    expect(after).toHaveLength(2);
    expect(after[0]?.name).toBe("スポットA");
    expect(after[0]?.address).toBe("更新後住所");
    expect(after[1]?.name).toBe("スポットB");
  });

  it("20件を超えて記録するとき、新しい20件のみ保持される", () => {
    for (let i = 1; i <= 25; i += 1) {
      recordSearchHistory(
        makePlace({
          name: `スポット${i}`,
          lat: 35 + i * 0.001,
          lng: 139 + i * 0.001,
        }),
      );
    }

    const loaded = loadSearchHistory();
    expect(loaded).toHaveLength(20);
    expect(loaded[0]?.name).toBe("スポット25");
    expect(loaded[19]?.name).toBe("スポット6");
  });
});

describe("検索履歴［異常系］", () => {
  it("履歴が未保存のとき、空配列になる", () => {
    expect(loadSearchHistory()).toEqual([]);
  });

  it("保存データのJSONが壊れているとき、空配列になる", () => {
    localStorage.setItem("mapart:search-history", "{broken json");
    expect(loadSearchHistory()).toEqual([]);
  });

  it("保存データが配列でないとき、空配列になる", () => {
    localStorage.setItem(
      "mapart:search-history",
      JSON.stringify({ name: "配列ではない" }),
    );
    expect(loadSearchHistory()).toEqual([]);
  });

  it("履歴に不正な要素が混ざるとき、正常な要素だけ読み戻される", () => {
    const valid = makePlace({ name: "正常スポット" });
    localStorage.setItem(
      "mapart:search-history",
      JSON.stringify([
        { name: "", lat: 35.68, lng: 139.75 },
        { name: "座標欠損" },
        valid,
      ]),
    );

    expect(loadSearchHistory()).toEqual([valid]);
  });
});
