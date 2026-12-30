import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useAppStore } from "../src/app/store";
import { ArtPanel } from "../src/components/ArtPanel";
import { Attribution } from "../src/components/Attribution";
import { LayersPanel } from "../src/components/LayersPanel";
import { PhotoBadge } from "../src/components/PhotoBadge";

beforeEach(() => {
  useAppStore.setState({
    mode: "art",
    center: [139.7528, 35.6852],
    zoom: 14,
    activeTab: null,
    photo: { source: "none", transform: "none", strength: 1 },
  });
});

describe("写真ベース切替［正常系］", () => {
  it("衛星ボタンをタップするとき、写真ソースが衛星になる", () => {
    render(<LayersPanel />);
    fireEvent.click(screen.getByRole("button", { name: "衛星" }));
    expect(useAppStore.getState().photo.source).toBe("satellite");
    expect(screen.getByRole("button", { name: "衛星" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("航空写真のあと配色ベクターをタップするとき、写真ソースがなしに戻る", () => {
    render(<LayersPanel />);
    fireEvent.click(screen.getByRole("button", { name: "航空写真" }));
    expect(useAppStore.getState().photo.source).toBe("aerial");
    fireEvent.click(screen.getByRole("button", { name: "配色ベクター" }));
    expect(useAppStore.getState().photo.source).toBe("none");
  });
});

describe("写真色変換［正常系］", () => {
  it("変換ボタンをタップするとき、変換種別が切り替わる", () => {
    useAppStore.setState({
      photo: { source: "satellite", transform: "none", strength: 1 },
    });
    render(<ArtPanel />);
    fireEvent.click(screen.getByRole("button", { name: "ExG" }));
    expect(useAppStore.getState().photo.transform).toBe("exg");
  });

  it("強さスライダーを動かすとき、強さが0..1で更新される", () => {
    useAppStore.setState({
      photo: { source: "satellite", transform: "exg", strength: 1 },
    });
    render(<ArtPanel />);
    fireEvent.change(screen.getByLabelText("変換の強さ"), {
      target: { value: "0.5" },
    });
    expect(useAppStore.getState().photo.strength).toBeCloseTo(0.5);
  });
});

describe("写真色変換［異常系］", () => {
  it("強さに範囲外を設定するとき、0..1に丸められる", () => {
    useAppStore.getState().setPhotoStrength(2);
    expect(useAppStore.getState().photo.strength).toBe(1);
    useAppStore.getState().setPhotoStrength(-1);
    expect(useAppStore.getState().photo.strength).toBe(0);
    useAppStore.getState().setPhotoStrength(Number.NaN);
    expect(useAppStore.getState().photo.strength).toBe(1);
  });
});

describe("写真出典・バッジ［正常系］", () => {
  it("衛星表示中に出典を開くとき、EOXの出典が見えて地理院は見えない", () => {
    useAppStore.setState({
      photo: { source: "satellite", transform: "none", strength: 1 },
    });
    render(<Attribution />);
    fireEvent.click(screen.getByRole("button", { name: "出典を表示" }));
    expect(screen.getByText(/EOxCloudless/)).toBeInTheDocument();
    expect(screen.queryByText(/国土地理院/)).not.toBeInTheDocument();
  });

  it("航空写真表示中に出典を開くとき、地理院の出典が見える", () => {
    useAppStore.setState({
      photo: { source: "aerial", transform: "none", strength: 1 },
    });
    render(<Attribution />);
    fireEvent.click(screen.getByRole("button", { name: "出典を表示" }));
    expect(screen.getByText(/国土地理院/)).toBeInTheDocument();
    expect(screen.queryByText(/EOxCloudless/)).not.toBeInTheDocument();
  });

  it("航空写真でズーム14未満のとき、出典は地理院ではなくEOXになる", () => {
    useAppStore.setState({
      zoom: 12,
      photo: { source: "aerial", transform: "exg", strength: 1 },
    });
    render(<Attribution />);
    fireEvent.click(screen.getByRole("button", { name: "出典を表示" }));
    expect(screen.getByText(/EOxCloudless/)).toBeInTheDocument();
    expect(screen.getByText(/CC BY 4.0/)).toBeInTheDocument();
    expect(screen.getByText(/Awesome Spectral Indices/)).toBeInTheDocument();
    expect(screen.queryByText(/国土地理院/)).not.toBeInTheDocument();
  });

  it("航空写真でズーム14未満のとき、衛星表示中バッジが出る", () => {
    useAppStore.setState({
      zoom: 12,
      photo: { source: "aerial", transform: "none", strength: 1 },
    });
    render(<PhotoBadge />);
    expect(screen.getByText("衛星表示中")).toBeInTheDocument();
  });

  it("衛星でズーム14超のとき、拡大表示バッジが出る", () => {
    useAppStore.setState({
      zoom: 16,
      photo: { source: "satellite", transform: "none", strength: 1 },
    });
    render(<PhotoBadge />);
    expect(screen.getByText("衛星（拡大表示）")).toBeInTheDocument();
  });

  it("通常範囲のとき、バッジは出ない", () => {
    useAppStore.setState({
      zoom: 14,
      photo: { source: "satellite", transform: "none", strength: 1 },
    });
    render(<PhotoBadge />);
    expect(screen.queryByText(/衛星/)).not.toBeInTheDocument();
  });
});
