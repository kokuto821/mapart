import { HttpResponse, http } from "msw";

export const OPENPOI_SUGGEST_URL = "https://api.openpoiapi.com/v1/suggest";
export const OPENPOI_SEARCH_URL = "https://api.openpoiapi.com/v1/search";

export const sampleSuggestResponse = {
  count: 2,
  scope: "nationwide",
  suggestions: [
    {
      name: "真鶴",
      address: "埼玉県川口市並木2-1-1",
      prefecture: "埼玉県",
      city: "川口市",
      lat: 35.79,
      lng: 139.74,
      level: 8,
      category: "restaurant",
      business_type: "restaurant",
      source: "jff",
      licenses: ["CC BY 2.1 JP"],
      attributions: ["川口市オープンデータ"],
      matched: ["真鶴"],
    },
    {
      name: "真鶴港食堂",
      address: "神奈川県足柄下郡真鶴町真鶴1947",
      prefecture: "神奈川県",
      city: "真鶴町",
      lat: 35.1562,
      lng: 139.1411,
      level: 8,
      category: "restaurant",
      business_type: "restaurant",
      source: "overture",
      licenses: ["CDLA-Permissive-2.0"],
      attributions: ["Overture Maps Foundation, overturemaps.org"],
      matched: ["真鶴"],
    },
  ],
  vocabulary: [
    {
      type: "place",
      label: "真鶴町",
      query: "真鶴町",
      prefecture: "神奈川県",
      city: "真鶴町",
      center: [139.13933, 35.15581] as [number, number],
      bbox: [139.13, 35.14, 139.15, 35.16],
      count: 19,
    },
  ],
  completion: "真鶴",
};

export const emptySuggestResponse = {
  count: 0,
  scope: "nationwide",
  suggestions: [],
  vocabulary: [],
  completion: "",
};

/** 意図的に皇居 [139.7528, 35.6852] から距離順ではない並びで返すサンプル */
export const sampleSearchResponse = {
  count: 3,
  scope: "view",
  results: [
    {
      name: "世田谷ラーメン",
      name_kana: "セタガヤラーメン",
      prefecture: "東京都",
      city: "世田谷区",
      address: "東京都世田谷区経堂1-1-1",
      category: "restaurant",
      business_type: "restaurant",
      lat: 35.64,
      lng: 139.63,
      level: "",
      source: "overture",
      licenses: ["CDLA-Permissive-2.0"],
      attributions: ["Overture Maps Foundation, overturemaps.org"],
      website: "https://example.com/setagaya-ramen",
      postcode: "156-0052",
      socials: [],
      brand: "",
      brand_id: "",
      name_en: "",
      source_updated_at: "2026-09-14",
    },
    {
      name: "丸の内ラーメン",
      name_kana: "マルノウチラーメン",
      prefecture: "東京都",
      city: "千代田区",
      address: "東京都千代田区丸の内1-1-1",
      category: "restaurant",
      business_type: "restaurant",
      lat: 35.6812,
      lng: 139.7671,
      level: "",
      source: "jff",
      licenses: ["CC BY 4.0"],
      attributions: ["東京都オープンデータ"],
      website: "https://example.com/marunouchi-ramen",
      postcode: "100-0005",
      socials: [],
      brand: "",
      brand_id: "",
      name_en: "",
      source_updated_at: "2026-09-14",
    },
    {
      name: "新宿ラーメン",
      name_kana: "シンジュクラーメン",
      prefecture: "東京都",
      city: "新宿区",
      address: "東京都新宿区新宿3-1-1",
      category: "restaurant",
      business_type: "restaurant",
      lat: 35.6896,
      lng: 139.7006,
      level: "",
      source: "overture",
      licenses: ["CDLA-Permissive-2.0"],
      attributions: ["Overture Maps Foundation, overturemaps.org"],
      website: "",
      postcode: "160-0022",
      socials: [],
      brand: "",
      brand_id: "",
      name_en: "",
      source_updated_at: "2026-09-14",
    },
  ],
};

export const emptySearchResponse = {
  count: 0,
  scope: "view",
  results: [],
};

export const openPoiHandlers = [
  http.get(OPENPOI_SUGGEST_URL, ({ request }) => {
    const q = new URL(request.url).searchParams.get("q") ?? "";
    if (q === "__429__") {
      return HttpResponse.json({ error: "Too Many Requests" }, { status: 429 });
    }
    if (q === "__500__") {
      return HttpResponse.json(
        { error: "Internal Server Error" },
        { status: 500 },
      );
    }
    if (q === "__network__") {
      return HttpResponse.error();
    }
    if (q === "__zero__") {
      return HttpResponse.json(emptySuggestResponse);
    }
    return HttpResponse.json(sampleSuggestResponse);
  }),

  http.get(OPENPOI_SEARCH_URL, ({ request }) => {
    const q = new URL(request.url).searchParams.get("q") ?? "";
    if (q === "__429__") {
      return HttpResponse.json({ error: "Too Many Requests" }, { status: 429 });
    }
    if (q === "__500__") {
      return HttpResponse.json(
        { error: "Internal Server Error" },
        { status: 500 },
      );
    }
    if (q === "__network__") {
      return HttpResponse.error();
    }
    if (q === "__zero__") {
      return HttpResponse.json(emptySearchResponse);
    }
    return HttpResponse.json(sampleSearchResponse);
  }),
];
