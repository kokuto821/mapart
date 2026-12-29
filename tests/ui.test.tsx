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
  it("アートタブをタップするとき、シートが開いてアートの見出しが見える", () => {
    render(
      <>
        <Footer />
        <Sheet />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "アート" }));
    expect(useAppStore.getState().activeTab).toBe("art");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("開いているタブを再タップするとき、シートが閉じる", () => {
    render(
      <>
        <Footer />
        <Sheet />
      </>,
    );
    const tab = screen.getByRole("button", { name: "アート" });
    fireEvent.click(tab);
    expect(useAppStore.getState().activeTab).toBe("art");
    fireEvent.click(tab);
    expect(useAppStore.getState().activeTab).toBeNull();
  });

  it("閉じるボタンをタップするとき、シートが閉じる", () => {
    useAppStore.setState({ activeTab: "settings" });
    render(<Sheet />);
    fireEvent.click(screen.getByLabelText("閉じる"));
    expect(useAppStore.getState().activeTab).toBeNull();
  });

  it("中央丸ボタンをタップするとき、モードが切り替わり中心とズームは変わらない", () => {
    render(<Footer />);
    fireEvent.click(screen.getByLabelText("地図モードに切り替え"));
    const s = useAppStore.getState();
    expect(s.mode).toBe("map");
    expect(s.center).toEqual([139.7528, 35.6852]);
    expect(s.zoom).toBe(14);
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

  it("フッターを表示するとき、3枠がアート・切替・設定の順に並ぶ", () => {
    render(<Footer />);
    const labels = screen
      .getAllByRole("button")
      .map((b) => b.getAttribute("aria-label"));
    expect(labels).toEqual(["アート", "地図モードに切り替え", "設定"]);
  });

  it("アートシートを開くとき、レイヤーと書き出し・共有の見出しが見える", () => {
    render(
      <>
        <Footer />
        <Sheet />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "アート" }));
    expect(
      screen.getByRole("heading", { name: "レイヤー" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "書き出し・共有" }),
    ).toBeInTheDocument();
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
    const art = screen.getByRole("button", { name: "アート" });
    const settings = screen.getByRole("button", { name: "設定" });
    fireEvent.click(art);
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
