import { Layers, Palette, Settings } from "lucide-react";
import { type Tab, useAppStore } from "../app/store";

function FooterButton({
  label,
  tab,
  children,
}: {
  label: string;
  tab: Tab;
  children: React.ReactNode;
}) {
  const activeTab = useAppStore((s) => s.activeTab);
  const toggleActiveTab = useAppStore((s) => s.toggleActiveTab);
  const active = activeTab === tab;
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={() => toggleActiveTab(tab)}
      className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${
        active ? "text-sky-700" : "text-neutral-600"
      }`}
    >
      {children}
      {label}
    </button>
  );
}

/**
 * フッター3枠: レイヤー / 中央丸ボタン（アート）/ 設定。
 * 中央丸ボタンは常にアートシート（テーマ・書き出し・共有）を開閉する。
 * モード切替ボタンは置かない（2026-12-29 Sato指定）。
 */
export function Footer() {
  const activeTab = useAppStore((s) => s.activeTab);
  const toggleActiveTab = useAppStore((s) => s.toggleActiveTab);
  const artSheetOpen = activeTab === "art";
  return (
    <nav
      aria-label="メインメニュー"
      className="absolute inset-x-0 bottom-0 z-[60] flex items-end border-t border-neutral-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <FooterButton label="レイヤー" tab="layers">
        <Layers className="size-6" aria-hidden />
      </FooterButton>
      <div className="flex flex-1 justify-center">
        <button
          type="button"
          onClick={() => toggleActiveTab("art")}
          aria-label={
            artSheetOpen ? "アートの詳細を閉じる" : "アートの詳細を開く"
          }
          aria-pressed={artSheetOpen}
          className="-mt-10 mb-4 flex size-16 items-center justify-center rounded-full bg-sky-600 text-white shadow-lg ring-4 ring-white"
        >
          <Palette className="size-8" aria-hidden />
        </button>
      </div>
      <FooterButton label="設定" tab="settings">
        <Settings className="size-6" aria-hidden />
      </FooterButton>
    </nav>
  );
}
