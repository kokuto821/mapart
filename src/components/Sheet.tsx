import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Drawer } from "vaul";
import { useAppStore } from "../app/store";
import { ArtPanel } from "./ArtPanel";
import { LayersPanel } from "./LayersPanel";
import { PlacePanel } from "./PlacePanel";
import { SettingsPanel } from "./SettingsPanel";
import {
  decideSheetSnap,
  type PointerSample,
  releaseVelocity,
  SHEET_SNAP_POINTS,
} from "./sheetSnap";

const PANELS = {
  layers: <LayersPanel />,
  art: <ArtPanel />,
  place: <PlacePanel />,
  settings: <SettingsPanel />,
} as const;

const TITLES = {
  layers: "レイヤー",
  art: "アート",
  settings: "設定",
  place: "場所",
} as const;

/**
 * ボトムシート骨格。開くときは60%、上ドラッグで100%、下ドラッグで画面の約18%の
 * ピーク（Googleマップの最低シート高さ程度、Sato指示 2026-12-31）で止まり、
 * ピークより下のスワイプ・閉じるボタン・同じタブ再タップで閉じる。
 * z-indexは最前面（z-[80]）: 検索ピン・浮動ボタン・検索バー・出典iアイコン・
 * フッターより手前に出す（Sato指示 2026-12-31）。閉じれば出典・フッターに到達できる。
 *
 * スワイプ感触（Sato指示 2027-01-01「GoogleMapより思った通りに動かない」）:
 * vaul既定は中点まで引かないと移らず速度も全体平均のため、離す瞬間の
 * 速度と短い移動で判定する自前判定（sheetSnap.ts）で行き先を上書きする。
 * 中身のスクロールは全画面のときだけ有効にし、それ以外はドラッグで
 * シート自体が動く（Googleマップと同じ。横カルーセルは pan-x で残す）。
 */
export function Sheet() {
  const activeTab = useAppStore((s) => s.activeTab);
  const toggleActiveTab = useAppStore((s) => s.toggleActiveTab);
  const [snap, setSnap] = useState<number | string | null>(0.6);
  // 開くたび60%から始める（前回のピーク/100%を引き継がない）
  useEffect(() => {
    if (activeTab !== null) setSnap(0.6);
  }, [activeTab]);
  // ドラッグ追跡: 開始スナップ・シート上端・指の軌跡（離す瞬間の速度用）
  const drag = useRef<{
    startSnap: number;
    startTop: number;
    samples: PointerSample[];
  } | null>(null);
  // vaulはmodal指定をRadix Dialogへ渡さないため、開くとbodyの
  // pointer-eventsと#rootのaria-hiddenがモーダル扱いになり、
  // フッターの別タブが押せなくなる。非モーダルとして復旧する。
  useEffect(() => {
    if (activeTab === null) return;
    const raf = requestAnimationFrame(() => {
      document.body.style.pointerEvents = "auto";
      document.getElementById("root")?.removeAttribute("aria-hidden");
    });
    return () => cancelAnimationFrame(raf);
  }, [activeTab]);
  return (
    <Drawer.Root
      modal={false}
      open={activeTab !== null}
      onOpenChange={(open) => {
        if (!open) toggleActiveTab(null);
      }}
      snapPoints={[...SHEET_SNAP_POINTS]}
      activeSnapPoint={snap}
      setActiveSnapPoint={setSnap}
      scrollLockTimeout={0}
      onRelease={(event) => {
        const started = drag.current;
        drag.current = null;
        if (!started) return;
        const samples = [
          ...started.samples,
          { y: event.clientY, t: event.timeStamp },
        ];
        const first = samples[0] ?? { y: event.clientY, t: event.timeStamp };
        const last = samples[samples.length - 1] ?? first;
        // vaul自身が閉じる条件（全体平均2px/ms超の下フリック等）に
        // 当たる場合はvaulの閉じに任せ、上書きしない
        const overallVelocity =
          last.t > first.t
            ? Math.abs(last.y - first.y) / (last.t - first.t)
            : 0;
        if (overallVelocity > 2 && last.y > first.y) return;
        // シートが実際に動いた量で判定する（中身スクロール時はほぼ0）
        const sheetTop = event.currentTarget.getBoundingClientRect().top;
        const decision = decideSheetSnap({
          startSnap: started.startSnap,
          draggedPx: sheetTop - started.startTop,
          velocityPxPerMs: releaseVelocity(samples),
          viewportHeight: window.innerHeight,
        });
        if (decision === "close") toggleActiveTab(null);
        else setSnap(decision);
      }}
    >
      <Drawer.Portal>
        <Drawer.Content
          className="fixed inset-x-0 bottom-0 z-[80] flex h-full max-h-[97%] flex-col rounded-t-2xl bg-white outline-none"
          onPointerDown={(e) => {
            drag.current = {
              startSnap: typeof snap === "number" ? snap : 0.6,
              startTop: e.currentTarget.getBoundingClientRect().top,
              samples: [{ y: e.clientY, t: e.timeStamp }],
            };
          }}
          onPointerMove={(e) => {
            drag.current?.samples.push({ y: e.clientY, t: e.timeStamp });
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        >
          <div>
            <Drawer.Handle className="mx-auto mt-2 h-1.5 w-12 rounded-full bg-neutral-300" />
            <div className="flex items-center justify-between px-4 py-3">
              <Drawer.Title className="text-base font-semibold">
                {activeTab ? TITLES[activeTab] : ""}
              </Drawer.Title>
              <button
                type="button"
                aria-label="閉じる"
                onClick={() => toggleActiveTab(null)}
                className="rounded-full p-1 text-neutral-500 hover:bg-neutral-100"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
          </div>
          <Drawer.Description className="sr-only">
            {activeTab ? TITLES[activeTab] : ""}のパネル
          </Drawer.Description>
          <div
            className={
              snap === 1
                ? "overflow-y-auto overscroll-contain px-4 pb-24 text-sm"
                : "touch-pan-x overflow-hidden px-4 pb-24 text-sm"
            }
          >
            {activeTab !== null && PANELS[activeTab]}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
