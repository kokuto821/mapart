import type { Place } from "./search";

export type PinIconKey =
  | "cafe"
  | "restaurant"
  | "ramen"
  | "bakery"
  | "sweets"
  | "bar"
  | "shop"
  | "station"
  | "park"
  | "hotel"
  | "hospital"
  | "school"
  | "shrine"
  | "default";

export interface PinStyle {
  icon: PinIconKey;
  color: string;
}

export interface MapPin {
  place: Place;
  selected: boolean;
  style: PinStyle;
  key: string;
}

const PIN_COLORS: Record<PinIconKey, string> = {
  cafe: "#7c4a2d",
  restaurant: "#ea580c",
  ramen: "#dc2626",
  bakery: "#ca8a04",
  sweets: "#db2777",
  bar: "#7c3aed",
  shop: "#0284c7",
  station: "#1d4ed8",
  park: "#16a34a",
  hotel: "#0d9488",
  hospital: "#e11d48",
  school: "#4f46e5",
  shrine: "#9a3412",
  default: "#475569",
};

interface CategoryRule {
  icon: Exclude<PinIconKey, "default">;
  pattern: RegExp;
}

const CATEGORY_RULES: readonly CategoryRule[] = [
  {
    icon: "ramen",
    pattern:
      /ラーメン|らーめん|つけ麺|つけめん|中華そば|(?:^|[^a-z])ramen(?:$|[^a-z])/,
  },
  {
    icon: "bakery",
    pattern:
      /(?<!ジャ|シャン)パン(?!ケーキ|ダ|ツ|トリー)|ベーカリー|ブーランジェリー|(?:^|[^a-z])(?:bakery|bakeries|bakers?|bread|boulangerie)(?:$|[^a-z])/,
  },
  {
    icon: "cafe",
    pattern:
      /喫茶|カフェ|コーヒー|珈琲|紅茶|ティールーム|エスプレッソ|(?:^|[^a-z])(?:cafes?|café|coffee|espresso|roastery|teahouse|tea[_ ]house|tea[_ ]room)(?:$|[^a-z])/,
  },
  {
    icon: "sweets",
    pattern:
      /ケーキ|スイーツ|パティスリー|デザート|和菓子|洋菓子|菓子|甘味|ジェラート|アイス|ドーナツ|クレープ|チョコ|(?:^|[^a-z])(?:sweets?|cakes?|pastry|pastries|patisserie|desserts?|gelato|ice[_ ]cream|donuts?|doughnuts?|chocolate|confectionery)(?:$|[^a-z])/,
  },
  {
    icon: "bar",
    pattern:
      /居酒屋|パブ|スナック|カクテル|ビアホール|ビアガーデン|立ち飲み|(?<!ハン|リ)バー(?!ガー|ベキュー|バー)|(?<!グロー)バル(?!ーン)|(?:^|[^a-z])(?:bars?|pubs?|izakaya|brewery|tavern|cocktails?|nightclub)(?:$|[^a-z])/,
  },
  {
    icon: "restaurant",
    pattern:
      /レストラン|飲食|食堂|定食|和食|洋食|中華|イタリアン|フレンチ|寿司|すし|鮨|焼肉|焼き肉|焼鳥|焼き鳥|うどん|そば|蕎麦|カレー|ピザ|ハンバーガー|バーガー|ファストフード|ファミレス|天ぷら|とんかつ|料理|ダイニング|ビストロ|グリル|ステーキ|海鮮|お好み焼き|たこ焼き|牛丼|弁当|(?:^|[^a-z])(?:restaurants?|dining|diners?|bistro|eatery|food|fast[_ ]food|sushi|yakiniku|yakitori|curry|pizza|burgers?|steak|seafood|noodles?|udon|soba|grill|kitchen|canteen|buffet)(?:$|[^a-z])/,
  },
  {
    icon: "station",
    pattern:
      /駅|鉄道|地下鉄|電車|ターミナル|バス停|停留所|(?:^|[^a-z])(?:stations?|subway|metro|railway|trains?|transit|terminal|bus[_ ]stop)(?:$|[^a-z])/,
  },
  {
    icon: "hospital",
    pattern:
      /病院|医院|薬局|クリニック|診療所|歯科|歯医者|医療|調剤|内科|外科|小児科|眼科|皮膚科|整形外科|動物病院|(?:^|[^a-z])(?:hospitals?|clinics?|medical|doctors?|dentist|pharmacy|pharmacies|drugstore|healthcare|veterinary)(?:$|[^a-z])/,
  },
  {
    icon: "school",
    pattern:
      /学校|大学|学園|学院|高校|中学|小学|幼稚園|保育園|専門学校|予備校|学習塾|教育|キャンパス|(?:^|[^a-z])(?:schools?|university|universities|colleges?|academy|kindergarten|preschool|campus|education)(?:$|[^a-z])/,
  },
  {
    icon: "shrine",
    pattern:
      /神社|寺院|寺社|神宮|大社|仏閣|寺|教会|(?:^|[^a-z])(?:shrines?|temples?|church|churches|cathedral|chapel|mosque|worship)(?:$|[^a-z])/,
  },
  {
    icon: "hotel",
    pattern:
      /ホテル|宿泊|旅館|民宿|ペンション|リゾート|ゲストハウス|ホステル|(?:^|[^a-z])(?:hotels?|inns?|hostels?|motel|lodge|resort|guesthouse|guest[_ ]house|ryokan|accommodation|lodging)(?:$|[^a-z])/,
  },
  {
    icon: "park",
    pattern:
      /公園|庭園|緑地|植物園|森林|広場|(?:^|[^a-z])(?<!car[_ ])parks?(?:$|[^a-z])|(?:^|[^a-z])(?:gardens?|botanical|playground|plaza|nature[_ ]reserve)(?:$|[^a-z])/,
  },
  {
    icon: "shop",
    pattern:
      /店舗|ショップ|商店|専門店|スーパー|コンビニ|モール|百貨店|デパート|小売|物販|雑貨|書店|アパレル|ファッション|家電|ブティック|市場|花屋|(?:^|[^a-z])(?:shops?|shopping|stores?|retail|markets?|supermarket|convenience|malls?|department|boutique|bookstore|grocery|florist)(?:$|[^a-z])/,
  },
];

const RAMEN_NAME_PATTERN =
  /ラーメン|らーめん|つけ麺|つけめん|(?:^|[^a-z])ramen(?:$|[^a-z])/;
const STATION_NAME_PATTERN =
  /(?<!道の)駅$|(?<!gas |fire |police )(?:^|[^a-z])station$/;

function normalizeText(value: string): string {
  return value.normalize("NFKC").trim().toLowerCase();
}

function matchCategoryIcon(category: string): PinIconKey | null {
  if (category === "") return null;
  for (const rule of CATEGORY_RULES) {
    if (rule.pattern.test(category)) {
      return rule.icon;
    }
  }
  return null;
}

function matchNameIcon(name: string): PinIconKey | null {
  if (name === "") return null;
  if (RAMEN_NAME_PATTERN.test(name)) {
    return "ramen";
  }
  if (STATION_NAME_PATTERN.test(name)) {
    return "station";
  }
  return null;
}

function formatCoord(value: number): string {
  return Number.isFinite(value) ? value.toFixed(6) : String(value);
}

/**
 * ズーム→ピン倍率の対応表（線形補間、両端でクランプ）。
 * 引くほど小さく（z8以下 0.55倍）、寄るほど大きく（z18以上 1.15倍）。
 * z15で等倍＝従来サイズ。
 */
const PIN_SCALE_ANCHORS: readonly (readonly [number, number])[] = [
  [8, 0.55],
  [12, 0.75],
  [15, 1],
  [18, 1.15],
];

/** 地図ズームに応じたピン表示倍率を返す。 */
export function pinScaleForZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  const first = PIN_SCALE_ANCHORS[0] as readonly [number, number];
  const last = PIN_SCALE_ANCHORS[PIN_SCALE_ANCHORS.length - 1] as readonly [
    number,
    number,
  ];
  if (zoom <= first[0]) return first[1];
  if (zoom >= last[0]) return last[1];
  for (let i = 1; i < PIN_SCALE_ANCHORS.length; i++) {
    const [z1, s1] = PIN_SCALE_ANCHORS[i] as readonly [number, number];
    if (zoom <= z1) {
      const [z0, s0] = PIN_SCALE_ANCHORS[i - 1] as readonly [number, number];
      return s0 + ((s1 - s0) * (zoom - z0)) / (z1 - z0);
    }
  }
  return last[1];
}

/** 場所の一意キー（重複排除・React key 用）を返す。 */
export function placeKey(place: Place): string {
  return `${place.name}@${formatCoord(place.lat)},${formatCoord(place.lng)}`;
}

/** 場所のカテゴリ（未一致時は名前）に応じたピンのアイコンと色を返す。 */
export function pinStyleForPlace(place: Place): PinStyle {
  const category = normalizeText(place.category);
  const icon =
    matchCategoryIcon(category) ??
    matchNameIcon(normalizeText(place.name)) ??
    "default";

  return {
    icon,
    color: PIN_COLORS[icon],
  };
}

function hasValidCoords(place: Place): boolean {
  return (
    Number.isFinite(place.lat) &&
    place.lat >= -90 &&
    place.lat <= 90 &&
    Number.isFinite(place.lng) &&
    place.lng >= -180 &&
    place.lng <= 180
  );
}

/** 検索結果と選択場所から、重複排除済み・選択ピン最後尾のピン配列を構築する。 */
export function buildPins(
  results: readonly Place[],
  selected: Place | null,
): MapPin[] {
  const selectedKey = selected !== null ? placeKey(selected) : null;
  const seen = new Set<string>();
  const pins: MapPin[] = [];

  for (const place of results) {
    if (!hasValidCoords(place)) continue;
    const key = placeKey(place);
    if (key === selectedKey || seen.has(key)) {
      continue;
    }
    seen.add(key);
    pins.push({
      place,
      selected: false,
      style: pinStyleForPlace(place),
      key,
    });
  }

  if (selected !== null && selectedKey !== null && hasValidCoords(selected)) {
    pins.push({
      place: selected,
      selected: true,
      style: pinStyleForPlace(selected),
      key: selectedKey,
    });
  }

  return pins;
}
