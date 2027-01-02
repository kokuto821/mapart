import { fireEvent, render, screen } from "@testing-library/react";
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
} from "vitest";
import { useAppStore } from "../src/app/store";
import { Footer } from "../src/components/Footer";
import { SearchBar } from "../src/components/SearchBar";
import { Sheet } from "../src/components/Sheet";
import { OPENPOI_SEARCH_URL, openPoiHandlers } from "./mocks/openpoi";

const server = setupServer(...openPoiHandlers);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

beforeEach(() => {
  localStorage.clear();
  useAppStore.setState({
    mode: "art",
    center: [139.7528, 35.6852],
    zoom: 14,
    activeTab: null,
    selectedPlace: null,
    searchResults: [],
    pendingMove: null,
  });
});

describe("検索UI［正常系］", () => {
  it("入力するとき、サジェストと場所候補が表示される", async () => {
    render(<SearchBar />);
    fireEvent.change(screen.getByLabelText("場所を検索"), {
      target: { value: "真鶴" },
    });
    expect(await screen.findByText("真鶴町")).toBeInTheDocument();
    expect(screen.getByText(/この周辺で探す/)).toBeInTheDocument();
  });

  it("候補を選ぶとき、場所詳細が開いて履歴に残る", async () => {
    render(
      <>
        <SearchBar />
        <Sheet />
      </>,
    );
    fireEvent.change(screen.getByLabelText("場所を検索"), {
      target: { value: "真鶴" },
    });
    const candidates = await screen.findAllByRole("button", {
      name: /真鶴港食堂/,
    });
    fireEvent.click(candidates[0] as HTMLElement);
    expect(
      await screen.findByRole("button", { name: /この場所でアートを作る/ }),
    ).toBeInTheDocument();
    expect(useAppStore.getState().selectedPlace?.name).toBeTruthy();
    expect(localStorage.getItem("mapart:search-history")).toContain(
      "attributions",
    );
  });

  it("候補から選ばずキーワード検索するとき、全候補と件数が表示される", async () => {
    render(<SearchBar />);
    const input = screen.getByLabelText("場所を検索");
    fireEvent.change(input, { target: { value: "ラーメン" } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);
    expect(await screen.findByText("3件")).toBeInTheDocument();
    expect(screen.getByText("丸の内ラーメン")).toBeInTheDocument();
    expect(screen.getByText("新宿ラーメン")).toBeInTheDocument();
    expect(screen.getByText("世田谷ラーメン")).toBeInTheDocument();
    expect(useAppStore.getState().searchResults).toHaveLength(3);
  });

  it("スマホキーボードで検索するとき、検索キー表示になりIME変換中のEnterでは検索しない", async () => {
    render(<SearchBar />);
    const input = screen.getByLabelText("場所を検索");
    expect(input).toHaveAttribute("enterkeyhint", "search");
    expect(input).toHaveAttribute("type", "search");
    fireEvent.change(input, { target: { value: "ラーメン" } });
    // IME変換確定のEnterはフォーム送信にしない
    expect(fireEvent.keyDown(input, { key: "Enter", isComposing: true })).toBe(
      false,
    );
    expect(screen.queryByText("3件")).not.toBeInTheDocument();
    // 変換中でないEnter（スマホの検索キー）は送信を通す
    expect(fireEvent.keyDown(input, { key: "Enter", isComposing: false })).toBe(
      true,
    );
    fireEvent.submit(input.closest("form") as HTMLFormElement);
    expect(await screen.findByText("3件")).toBeInTheDocument();
  });

  it("候補が上限に達するとき、上限まで表示していることが分かる", async () => {
    server.use(
      http.get(OPENPOI_SEARCH_URL, () =>
        HttpResponse.json({
          count: 100,
          results: Array.from({ length: 100 }, (_, i) => ({
            name: `候補${i}`,
            address: "東京都",
            category: "cafe",
            lat: 35.6852 + i * 0.0001,
            lng: 139.7528,
            licenses: [],
            attributions: [],
          })),
        }),
      ),
    );
    render(<SearchBar />);
    const input = screen.getByLabelText("場所を検索");
    fireEvent.change(input, { target: { value: "カフェ" } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);
    expect(
      await screen.findByText("100件（上限100件まで表示）"),
    ).toBeInTheDocument();
    expect(screen.getByText("候補99")).toBeInTheDocument();
  });

  it("この場所でアートを作るとき、中心と選択場所を保ってアートシートが開く", async () => {
    const place = {
      name: "皇居",
      category: "park",
      address: "東京都千代田区",
      prefecture: "東京都",
      city: "千代田区",
      lat: 35.6852,
      lng: 139.7528,
      website: "",
      licenses: ["CC BY 4.0"],
      attributions: ["テスト出典"],
      source: "test",
    };
    useAppStore.setState({ selectedPlace: place, activeTab: "place" });
    render(<Sheet />);
    fireEvent.click(
      screen.getByRole("button", { name: /この場所でアートを作る/ }),
    );
    const s = useAppStore.getState();
    expect(s.mode).toBe("art");
    expect(s.activeTab).toBe("art");
    expect(s.center).toEqual([139.7528, 35.6852]);
    expect(s.selectedPlace).toEqual(place);
  });
});

describe("検索UI［異常系］", () => {
  it("検索APIが429のとき、検索欄内だけに再試行つきエラーが出てフッターは生きている", async () => {
    render(
      <>
        <SearchBar />
        <Footer />
      </>,
    );
    fireEvent.change(screen.getByLabelText("場所を検索"), {
      target: { value: "__429__" },
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /混み合っています/,
    );
    expect(screen.getByRole("button", { name: "再試行" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "レイヤー" })).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "アートの詳細を開く" }),
    ).toBeEnabled();
  });

  it("結果がゼロのとき、エラーではなく見つからなかった表示になる", async () => {
    render(<SearchBar />);
    fireEvent.change(screen.getByLabelText("場所を検索"), {
      target: { value: "__zero__" },
    });
    expect(await screen.findByText(/見つかりませんでした/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
