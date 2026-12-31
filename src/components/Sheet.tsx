import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { Drawer } from "vaul";
import { useAppStore } from "../app/store";
import { ArtPanel } from "./ArtPanel";
import { LayersPanel } from "./LayersPanel";
import { PlacePanel } from "./PlacePanel";

const TITLES = {
  layers: "レイヤー",
  art: "アート",
  settings: "設定",
  place: "場所",
} as const;

/**
 * ボトムシート骨格。既定60%、上ドラッグで100%、閉じるボタンと下スワイプで閉じる。
 * レイヤーシートにベース切替・重ね要素、アートシートにテーマ・書き出し・共有の
 * 置き場を用意する。中身は各フェーズで実装する。
 * z-indexは最前面（z-[80]）: 検索ピン・浮動ボタン・検索バー・出典iアイコン・
 * フッターより手前に出す（Sato指示 2026-12-31）。閉じれば出典・フッターに到達できる。
 */
export function Sheet() {
  const activeTab = useAppStore((s) => s.activeTab);
  const toggleActiveTab = useAppStore((s) => s.toggleActiveTab);
  const [snap, setSnap] = useState<number | string | null>(0.6);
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
      snapPoints={[0.6, 1]}
      activeSnapPoint={snap}
      setActiveSnapPoint={setSnap}
    >
      <Drawer.Portal>
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-[80] flex h-full max-h-[97%] flex-col rounded-t-2xl bg-white outline-none">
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
          <Drawer.Description className="sr-only">
            {activeTab ? TITLES[activeTab] : ""}のパネル
          </Drawer.Description>
          <div className="overflow-y-auto px-4 pb-24 text-sm">
            {activeTab === "layers" ? (
              <LayersPanel />
            ) : activeTab === "art" ? (
              <ArtPanel />
            ) : activeTab === "place" ? (
              <PlacePanel />
            ) : (
              <p className="text-neutral-500">
                出典・About・保存データの削除はここに入ります。
              </p>
            )}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
