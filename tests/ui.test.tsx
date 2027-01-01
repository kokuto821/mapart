import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAppStore } from "../src/app/store";
import { Attribution } from "../src/components/Attribution";
import { Footer } from "../src/components/Footer";
import { Sheet } from "../src/components/Sheet";

beforeEach(() => {
  useAppStore.setState({
    mode: "art",
    center: [139.7528, 35.6852],
    zoom: 14,
    bearing: 0,
    pitch: 0,
    pendingMove: null,
    activeTab: null,
    photo: { source: "none", transform: "none", strength: 1 },
  });
});

describe("出典表示［正常系］", () => {
  it("表示するとき、出典文言は隠れてiアイコンボタンだけが見える", () => {
    render(<Attribution />);
    const btn = screen.getByRole("button", { name: "出典を表示" });
    expect(btn).toBeInTheDocument();
    expect(btn).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByText(/© OpenStreetMap contributors \/ OpenFreeMap/),
    ).not.toBeInTheDocument();
  });

  it("iアイコンをタップするとき、地図と表示中写真の出典が展開される", () => {
    useAppStore.setState({
      photo: { source: "satellite", transform: "none", strength: 1 },
    });
    render(<Attribution />);
    fireEvent.click(screen.getByRole("button", { name: "出典を表示" }));
    expect(
      screen.getByText(/© OpenStreetMap contributors \/ OpenFreeMap/),
    ).toBeInTheDocument();
    expect(screen.getByText(/EOxCloudless/)).toBeInTheDocument();
    expect(screen.queryByText(/国土地理院/)).not.toBeInTheDocument();
    expect(screen.getByText(/OpenPOI API/)).toBeInTheDocument();
  });
});

describe("フッター・シート［正常系］", () => {
  it("レイヤータブをタップするとき、シートが開いてベース切替の置き場が見える", () => {
    render(
      <>
        <Footer />
        <Sheet />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "レイヤー" }));
    expect(useAppStore.getState().activeTab).toBe("layers");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "ベース" })).toBeInTheDocument();
    expect(screen.getByText(/重ねる要素/)).toBeInTheDocument();
  });

  it("開いているタブを再タップするとき、シートが閉じる", () => {
    render(
      <>
        <Footer />
        <Sheet />
      </>,
    );
    const tab = screen.getByRole("button", { name: "レイヤー" });
    fireEvent.click(tab);
    expect(useAppStore.getState().activeTab).toBe("layers");
    fireEvent.click(tab);
    expect(useAppStore.getState().activeTab).toBeNull();
  });

  it("閉じるボタンをタップするとき、シートが閉じる", () => {
    useAppStore.setState({ activeTab: "settings" });
    render(<Sheet />);
    fireEvent.click(screen.getByLabelText("閉じる"));
    expect(useAppStore.getState().activeTab).toBeNull();
  });

  it("地図モード中に中央丸ボタンをタップするとき、モードは変わらずアートシートが開く", () => {
    useAppStore.setState({ mode: "map" });
    render(
      <>
        <Footer />
        <Sheet />
      </>,
    );
    fireEvent.click(screen.getByLabelText("アートの詳細を開く"));
    const s = useAppStore.getState();
    expect(s.mode).toBe("map");
    expect(s.activeTab).toBe("art");
    expect(s.center).toEqual([139.7528, 35.6852]);
    expect(s.zoom).toBe(14);
  });

  it("アートモード中に中央丸ボタンをタップするとき、アートシートが開く", () => {
    render(
      <>
        <Footer />
        <Sheet />
      </>,
    );
    fireEvent.click(screen.getByLabelText("アートの詳細を開く"));
    const s = useAppStore.getState();
    expect(s.mode).toBe("art");
    expect(s.activeTab).toBe("art");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("初期表示［正常系］", () => {
  it("初期状態のとき、アートモードで皇居中心z14・シートは閉じている", () => {
    const s = useAppStore.getState();
    expect(s.mode).toBe("art");
    expect(s.center).toEqual([139.7528, 35.6852]);
    expect(s.zoom).toBe(14);
    expect(s.activeTab).toBeNull();
  });

  it("フッターを表示するとき、3枠がレイヤー・アート・設定の順に並ぶ", () => {
    render(<Footer />);
    const labels = screen
      .getAllByRole("button")
      .map((b) => b.getAttribute("aria-label"));
    expect(labels).toEqual(["レイヤー", "アートの詳細を開く", "設定"]);
  });

  it("アートシートを開くとき、テーマと書き出し・共有の見出しが見えてレイヤーはない", () => {
    render(
      <>
        <Footer />
        <Sheet />
      </>,
    );
    fireEvent.click(screen.getByLabelText("アートの詳細を開く"));
    expect(screen.getByRole("heading", { name: "テーマ" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "書き出し・共有" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "レイヤー" }),
    ).not.toBeInTheDocument();
  });
});

describe("タブ切替・出典畳み［正常系］", () => {
  it("シート開放中に別タブをタップするとき、閉じずにタブが切り替わる", () => {
    render(
      <>
        <Footer />
        <Sheet />
      </>,
    );
    const layers = screen.getByRole("button", { name: "レイヤー" });
    const settings = screen.getByRole("button", { name: "設定" });
    fireEvent.click(layers);
    fireEvent.click(settings);
    expect(useAppStore.getState().activeTab).toBe("settings");
  });

  it("展開した出典を再タップするとき、文言が畳まれてiアイコンだけに戻る", () => {
    render(<Attribution />);
    fireEvent.click(screen.getByRole("button", { name: "出典を表示" }));
    const btn = screen.getByRole("button", { name: "出典を隠す" });
    expect(btn).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(btn);
    expect(screen.getByRole("button", { name: "出典を表示" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(
      screen.queryByText(/© OpenStreetMap contributors \/ OpenFreeMap/),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/EOxCloudless/)).not.toBeInTheDocument();
  });
});

import { MapControls } from "../src/map/MapControls";

describe("地図浮動ボタン［正常系］", () => {
  it("表示するとき、現在地ボタンと方位磁石ボタンが見える", () => {
    render(<MapControls />);
    expect(
      screen.getByRole("button", { name: "現在地へ移動" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "北向きにリセット" }),
    ).toBeInTheDocument();
  });

  it("現在地ボタンを押して取得できるとき、中心が現在地へ移動しズームは15以上になる", () => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (ok: PositionCallback) =>
          ok({
            coords: { longitude: 139.7, latitude: 35.6 },
          } as GeolocationPosition),
      },
    });
    useAppStore.setState({ zoom: 10 });
    render(<MapControls />);
    fireEvent.click(screen.getByRole("button", { name: "現在地へ移動" }));
    const s = useAppStore.getState();
    expect(s.center).toEqual([139.7, 35.6]);
    expect(s.zoom).toBe(15);
    expect(s.pendingMove?.center).toEqual([139.7, 35.6]);
  });

  it("方位が傾いているとき、方位磁石の針がbearingに合わせて回る", () => {
    useAppStore.setState({ bearing: 90, pitch: 30 });
    render(<MapControls />);
    const needle = screen.getByTestId("compass-needle");
    expect(needle.style.transform).toBe("rotate(-90deg)");
  });

  it("方位磁石ボタンを押すとき、bearingとpitchが0にリセットされる", () => {
    useAppStore.setState({ bearing: 90, pitch: 30 });
    render(<MapControls />);
    fireEvent.click(screen.getByRole("button", { name: "北向きにリセット" }));
    const s = useAppStore.getState();
    expect(s.bearing).toBe(0);
    expect(s.pitch).toBe(0);
    expect(s.pendingMove?.bearing).toBe(0);
    expect(s.pendingMove?.pitch).toBe(0);
  });
});

describe("地図浮動ボタン［異常系］", () => {
  it("現在地の取得を拒否されるとき、小さなエラーが出て中心は変わらない", () => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (
          _ok: PositionCallback,
          ng: PositionErrorCallback,
        ) => ng({ code: 1, message: "denied" } as GeolocationPositionError),
      },
    });
    render(<MapControls />);
    fireEvent.click(screen.getByRole("button", { name: "現在地へ移動" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      /現在地を取得できませんでした/,
    );
    expect(useAppStore.getState().center).toEqual([139.7528, 35.6852]);
  });
});

import { cloneTheme, DEFAULT_THEME } from "../src/art/theme";

describe("アートシート［正常系］", () => {
  beforeEach(() => {
    localStorage.clear();
    useAppStore.setState({
      theme: cloneTheme(DEFAULT_THEME),
      boundaryVisible: false,
      activeTab: "art",
    });
  });

  it("アートシートを開くとき、現在のテーマ名と7色見本が見える", () => {
    render(<Sheet />);
    expect(screen.getByText(/現在.*北欧/)).toBeInTheDocument();
    expect(screen.getAllByTestId("theme-swatch")).toHaveLength(7);
  });

  it("プリセットをタップするとき、テーマが切り替わる", () => {
    render(<Sheet />);
    fireEvent.click(screen.getByRole("button", { name: /ネオン夜景/ }));
    expect(useAppStore.getState().theme.name).toBe("ネオン夜景");
    expect(useAppStore.getState().theme.colors.background).toBe("#0b1026");
  });

  it("変異ボタンを押すとき、子孫候補が6つ出てタップで適用される", () => {
    render(<Sheet />);
    fireEvent.click(screen.getByRole("button", { name: "変異させる" }));
    const candidates = screen.getAllByRole("button", { name: /変異候補/ });
    expect(candidates).toHaveLength(6);
    fireEvent.click(candidates[0] as HTMLElement);
    expect(useAppStore.getState().theme.name).toMatch(/変異1/);
  });

  it("名前を付けて保存するとき、保存済み一覧に出て削除できる", () => {
    render(<Sheet />);
    fireEvent.change(screen.getByLabelText("テーマ名"), {
      target: { value: "わたしの色" },
    });
    fireEvent.click(screen.getByRole("button", { name: "保存する" }));
    expect(
      screen.getByRole("button", { name: /わたしの色を適用/ }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "わたしの色を削除" }));
    expect(
      screen.queryByRole("button", { name: /わたしの色を適用/ }),
    ).not.toBeInTheDocument();
  });

  it("共有ボタンを押すとき、テーマ込みURLがコピーされる", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    render(<Sheet />);
    fireEvent.click(screen.getByRole("button", { name: "URLをコピー" }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("t="));
    expect(await screen.findByText(/コピーしました/)).toBeInTheDocument();
  });
});

describe("レイヤーシート［正常系］", () => {
  beforeEach(() => {
    useAppStore.setState({
      theme: cloneTheme(DEFAULT_THEME),
      boundaryVisible: false,
      activeTab: "layers",
    });
  });

  it("文字トグルを切るとき、テーマの文字表示がオフになる", () => {
    render(<Sheet />);
    fireEvent.click(screen.getByRole("switch", { name: "文字" }));
    expect(useAppStore.getState().theme.visible.label).toBe(false);
  });

  it("境界線トグルを入れるとき、境界線表示がオンになる", () => {
    render(<Sheet />);
    fireEvent.click(screen.getByRole("switch", { name: "境界線" }));
    expect(useAppStore.getState().boundaryVisible).toBe(true);
  });
});

describe("UI調整［正常系］", () => {
  it("浮動ボタンを表示するとき、右上（検索バーの下）に置かれる", () => {
    const { container } = render(<MapControls />);
    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper.className).toContain("top-");
    expect(wrapper.className).not.toContain("bottom-");
  });
});

describe("設定カルーセル［正常系］", () => {
  it("設定を開くとき、アイコンカードが並び詳細は1つだけ見える", () => {
    useAppStore.setState({ activeTab: "settings" });
    render(<Sheet />);
    for (const name of ["プライバシー", "保存データ", "出典・About"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    expect(screen.getByText(/アカウントなし/)).toBeInTheDocument();
    expect(screen.queryByText(/EOxCloudless/)).not.toBeInTheDocument();
    // カードはアイコン＋タイトルだけ（小見出しなし）
    for (const sub of ["端末内だけ", "削除できる", "データの出典"]) {
      expect(screen.queryByText(sub)).not.toBeInTheDocument();
    }
  });

  it("出典カードをタップするとき、出典全文が見える", () => {
    useAppStore.setState({ activeTab: "settings" });
    render(<Sheet />);
    fireEvent.click(screen.getByRole("button", { name: "出典・About" }));
    expect(screen.getByText(/EOxCloudless/)).toBeInTheDocument();
    expect(screen.getByText(/Awesome Spectral Indices/)).toBeInTheDocument();
  });

  it("保存データカードで削除するとき、2段階確認で消える", () => {
    localStorage.setItem("mapart:test", "1");
    useAppStore.setState({ activeTab: "settings" });
    render(<Sheet />);
    fireEvent.click(screen.getByRole("button", { name: "保存データ" }));
    fireEvent.click(screen.getByRole("button", { name: "保存データを削除" }));
    expect(localStorage.getItem("mapart:test")).toBe("1");
    fireEvent.click(screen.getByRole("button", { name: "本当に削除する" }));
    expect(localStorage.getItem("mapart:test")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(/削除しました/);
  });
});

describe("レイヤーアイコン［正常系］", () => {
  it("レイヤーを開くとき、ベース3種と重ねる要素チップが見える", () => {
    useAppStore.setState({ activeTab: "layers" });
    render(<Sheet />);
    for (const name of ["配色ベクター", "衛星", "航空写真"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    for (const name of [
      "背景・陸地",
      "水",
      "緑",
      "道路",
      "建物",
      "鉄道",
      "文字",
      "境界線",
    ]) {
      expect(screen.getByRole("switch", { name })).toBeInTheDocument();
    }
  });
});
