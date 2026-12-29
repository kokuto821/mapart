import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useAppStore } from "../src/app/store";
import { Attribution } from "../src/components/Attribution";
import { Footer } from "../src/components/Footer";
import { Sheet } from "../src/components/Sheet";

beforeEach(() => {
  useAppStore.setState({
    mode: "art",
    center: [139.7528, 35.6852],
    zoom: 14,
    activeTab: null,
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

  it("iアイコンをタップするとき、地図・衛星・航空写真の出典が展開される", () => {
    render(<Attribution />);
    fireEvent.click(screen.getByRole("button", { name: "出典を表示" }));
    expect(
      screen.getByText(/© OpenStreetMap contributors \/ OpenFreeMap/),
    ).toBeInTheDocument();
    expect(screen.getByText(/EOxCloudless/)).toBeInTheDocument();
    expect(screen.getByText(/国土地理院/)).toBeInTheDocument();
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
    expect(screen.getByText(/ベース切替/)).toBeInTheDocument();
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
