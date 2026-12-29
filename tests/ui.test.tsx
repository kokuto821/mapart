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
  it("表示するとき、地図の出典が見える", () => {
    render(<Attribution />);
    expect(
      screen.getByText(/© OpenStreetMap contributors \/ OpenFreeMap/),
    ).toBeInTheDocument();
  });

  it("出典をタップするとき、衛星と航空写真の出典も展開される", () => {
    render(<Attribution />);
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByText(/EOxCloudless/)).toBeInTheDocument();
    expect(screen.getByText(/国土地理院/)).toBeInTheDocument();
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

  it("フッターを表示するとき、5枠がレイヤー・アート・切替・設定・共有の順に並ぶ", () => {
    render(<Footer />);
    const labels = screen
      .getAllByRole("button")
      .map((b) => b.getAttribute("aria-label"));
    expect(labels).toEqual([
      "レイヤー",
      "アート",
      "地図モードに切り替え",
      "設定",
      "共有",
    ]);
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
    const art = screen.getByRole("button", { name: "アート" });
    fireEvent.click(layers);
    fireEvent.click(art);
    expect(useAppStore.getState().activeTab).toBe("art");
  });

  it("展開した出典を再タップするとき、畳まれる", () => {
    render(<Attribution />);
    const btn = screen.getByRole("button");
    fireEvent.click(btn);
    expect(btn).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(btn);
    expect(btn).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(/EOxCloudless/)).not.toBeInTheDocument();
  });
});
