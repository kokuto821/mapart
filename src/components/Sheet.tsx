import { X } from "lucide-react";
import { useState } from "react";
import { Drawer } from "vaul";
import { useAppStore } from "../app/store";

const TITLES = { layers: "レイヤー", art: "アート", settings: "設定" } as const;

/**
 * ボトムシート骨格。既定60%、上ドラッグで100%、閉じるボタンと下スワイプで閉じる。
 * レイヤーシートにベース切替・重ね要素、アートシートにテーマ・書き出し・共有の
 * 置き場を用意する。中身は各フェーズで実装する。
 */
export function Sheet() {
  const activeTab = useAppStore((s) => s.activeTab);
  const toggleActiveTab = useAppStore((s) => s.toggleActiveTab);
  const [snap, setSnap] = useState<number | string | null>(0.6);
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
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 flex h-full max-h-[97%] flex-col rounded-t-2xl bg-white outline-none">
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
          <div className="overflow-y-auto px-4 pb-24 text-sm text-neutral-500">
            {activeTab === "layers" ? (
              <>
                <section>
                  <h2 className="text-sm font-semibold text-neutral-700">
                    ベース
                  </h2>
                  <p>
                    ベース切替（配色ベクター／衛星／航空写真）はここに入ります。
                  </p>
                </section>
                <section className="mt-6">
                  <h2 className="text-sm font-semibold text-neutral-700">
                    重ねる要素
                  </h2>
                  <p>
                    道路・建物・鉄道・文字・境界線のオンオフはここに入ります。
                  </p>
                </section>
              </>
            ) : activeTab === "art" ? (
              <>
                <section>
                  <h2 className="text-sm font-semibold text-neutral-700">
                    テーマ
                  </h2>
                  <p>
                    テーマ名と7色の色見本、プリセット一覧、変異と子孫候補、カスタム編集、写真の色変換と強さはここに入ります。
                  </p>
                </section>
                <section className="mt-6">
                  <h2 className="text-sm font-semibold text-neutral-700">
                    書き出し・共有
                  </h2>
                  <p>PNG保存とURL共有はここに入ります。</p>
                </section>
              </>
            ) : (
              <p>Phase 0 の骨格です。中身は今後のフェーズで実装します。</p>
            )}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
