import { useEffect, useState } from "react";

const UPDATED_KEY = "mapart:sw-updated";

/**
 * オフライン表示と更新通知。
 * SWはautoUpdate（新版即時有効化）で、controllerchange時に印を付けて
 * 再読み込み後の画面で「更新しました」を一度だけ出す。
 */
export function PwaStatus() {
  const [offline, setOffline] = useState(() => !navigator.onLine);
  const [updated, setUpdated] = useState(false);

  useEffect(() => {
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    try {
      if (sessionStorage.getItem(UPDATED_KEY) === "1") {
        sessionStorage.removeItem(UPDATED_KEY);
        setUpdated(true);
      }
    } catch {
      // ストレージ不可でも表示は止めない
    }
    const sw = navigator.serviceWorker;
    let hadController = !!sw?.controller;
    let reloading = false;
    const onControllerChange = () => {
      if (!hadController) {
        hadController = true; // 初回インストールでは再読み込みしない
        return;
      }
      if (reloading) return;
      reloading = true;
      try {
        sessionStorage.setItem(UPDATED_KEY, "1");
      } catch {
        // 印が付けられなくても再読み込みはする
      }
      window.location.reload();
    };
    sw?.addEventListener("controllerchange", onControllerChange);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      sw?.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  if (!offline && !updated) return null;
  return (
    <div
      role="status"
      className="absolute top-28 left-1/2 z-[75] -translate-x-1/2 rounded-full bg-neutral-800/90 px-4 py-1.5 text-xs font-semibold text-white shadow"
    >
      {offline
        ? "オフラインです。地図タイルは表示できません"
        : "新しい版に更新しました"}
      {updated && !offline && (
        <button
          type="button"
          aria-label="更新通知を閉じる"
          onClick={() => setUpdated(false)}
          className="ml-2 underline"
        >
          閉じる
        </button>
      )}
    </div>
  );
}
