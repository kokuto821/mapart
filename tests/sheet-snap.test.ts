import { describe, expect, it } from "vitest";
import { decideSheetSnap, releaseVelocity } from "../src/components/sheetSnap";

// 画面高844px（iPhone相当）でのドラッグ量・速度で判定する
const H = 844;
const decide = (startSnap: number, draggedPx: number, velocityPxPerMs = 0) =>
  decideSheetSnap({ startSnap, draggedPx, velocityPxPerMs, viewportHeight: H });

describe("シートのスナップ判定［正常系］", () => {
  it("60%からゆっくり60px下へ引くとき、ピークへ移る（中点まで引かなくてよい）", () => {
    expect(decide(0.6, 60)).toBe(0.21);
  });

  it("60%からゆっくり60px上へ引くとき、全画面へ移る", () => {
    expect(decide(0.6, -60)).toBe(1);
  });

  it("60%から少しだけ（20px）引くとき、60%に戻る", () => {
    expect(decide(0.6, 20)).toBe(0.6);
    expect(decide(0.6, -20)).toBe(0.6);
  });

  it("ピークから上へ60px引くとき、60%へ移る", () => {
    expect(decide(0.21, -60)).toBe(0.6);
  });

  it("短く速く下へフリックするとき、距離が小さくてもピークへ移る", () => {
    // 25pxを勢いよく（0.8px/ms）下へ
    expect(decide(0.6, 25, 0.8)).toBe(0.21);
  });

  it("ピークから速く上へフリックするとき、全画面まで飛ぶ", () => {
    expect(decide(0.21, -40, -1.2)).toBe(1);
  });

  it("全画面から下へ60px引くとき、60%へ移る", () => {
    expect(decide(1, 60)).toBe(0.6);
  });

  it("ピークから下へ45px引くとき、閉じる", () => {
    expect(decide(0.21, 45)).toBe("close");
  });

  it("ピークから短く速く下へフリックするとき、閉じる", () => {
    expect(decide(0.21, 15, 0.6)).toBe("close");
  });

  it("ピークから少しだけ下へ引くとき、ピークに戻る", () => {
    expect(decide(0.21, 15, 0.05)).toBe(0.21);
  });
});

describe("シートのスナップ判定［異常系］", () => {
  it("全画面から上へ引くとき、全画面のまま", () => {
    expect(decide(1, -80, -1)).toBe(1);
  });

  it("ドラッグ量0のとき、元の位置のまま", () => {
    expect(decide(0.6, 0)).toBe(0.6);
  });

  it("シートが動いていないとき、速度があっても元の位置のまま（中身スクロールの勢い）", () => {
    expect(decide(1, 0, 0.9)).toBe(1);
    expect(decide(0.6, 2, 0.9)).toBe(0.6);
  });

  it("引いた向きと逆の速度で離すとき、速度を無視して距離で判定する", () => {
    // 下へ20px引いたが離す瞬間は上向き速度 → 戻る
    expect(decide(0.6, 20, -0.9)).toBe(0.6);
  });
});

describe("離す瞬間の速度［正常系］", () => {
  it("直近100msの移動から速度を出すとき、ゆっくり引いて最後にフリックした分が効く", () => {
    const samples = [
      { y: 400, t: 0 },
      { y: 410, t: 400 },
      { y: 420, t: 800 },
      { y: 460, t: 850 },
      { y: 500, t: 900 },
    ];
    // 全体平均なら100px/900ms=0.11だが、直近は80px/100ms=0.8
    expect(releaseVelocity(samples)).toBeCloseTo(0.8, 1);
  });

  it("止めてから離すとき、速度はほぼ0になる", () => {
    const samples = [
      { y: 400, t: 0 },
      { y: 500, t: 100 },
      { y: 500, t: 400 },
    ];
    expect(releaseVelocity(samples)).toBe(0);
  });
});
