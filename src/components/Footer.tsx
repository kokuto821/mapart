import {
  Layers,
  Map as MapIcon,
  Palette,
  Settings,
  Share2,
} from "lucide-react";
import { type Tab, useAppStore } from "../app/store";

function FooterButton({
  label,
  tab,
  children,
}: {
  label: string;
  tab?: Tab;
  children: React.ReactNode;
}) {
  const activeTab = useAppStore((s) => s.activeTab);
  const toggleActiveTab = useAppStore((s) => s.toggleActiveTab);
  const active = tab !== undefined && activeTab === tab;
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={tab ? active : undefined}
      onClick={() => tab && toggleActiveTab(tab)}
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
 * フッター5枠: レイヤー / アート / 中央丸ボタン（モード切替）/ 設定 / 共有。
 */
export function Footer() {
  const mode = useAppStore((s) => s.mode);
  const toggleMode = useAppStore((s) => s.toggleMode);
  return (
    <nav
      aria-label="メインメニュー"
      className="absolute inset-x-0 bottom-0 z-[60] flex items-end border-t border-neutral-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <FooterButton label="レイヤー" tab="layers">
        <Layers className="size-6" aria-hidden />
      </FooterButton>
      <FooterButton label="アート" tab="art">
        <Palette className="size-6" aria-hidden />
      </FooterButton>
      <div className="flex flex-1 justify-center">
        <button
          type="button"
          onClick={toggleMode}
          aria-label={
            mode === "art" ? "地図モードに切り替え" : "アートモードに切り替え"
          }
          className="-mt-6 flex size-14 items-center justify-center rounded-full bg-sky-600 text-white shadow-lg ring-4 ring-white"
        >
          {mode === "art" ? (
            <MapIcon className="size-7" aria-hidden />
          ) : (
            <Palette className="size-7" aria-hidden />
          )}
        </button>
      </div>
      <FooterButton label="設定" tab="settings">
        <Settings className="size-6" aria-hidden />
      </FooterButton>
      <FooterButton label="共有">
        <Share2 className="size-6" aria-hidden />
      </FooterButton>
    </nav>
  );
}
