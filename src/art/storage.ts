import { type Theme, validateTheme } from "./theme";

/**
 * 端末内保存（localStorage、名前空間 mapart:）。サーバーへは送らない。
 * 壊れたデータは空扱いにして、アプリ全体を止めない（部分障害隔離）。
 */

const CUSTOM_THEMES_KEY = "mapart:custom-themes";
const CURRENT_THEME_KEY = "mapart:current-theme";

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 容量超過・プライベートモード等では保存を諦める（表示は止めない）
  }
}

export function loadCustomThemes(): Theme[] {
  const raw = readJson(CUSTOM_THEMES_KEY);
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => validateTheme(entry))
    .filter((theme): theme is Theme => theme !== null);
}

/** 同名は上書き。保存後の一覧を返す。 */
export function saveCustomTheme(theme: Theme): Theme[] {
  const rest = loadCustomThemes().filter((t) => t.name !== theme.name);
  const next = [...rest, theme];
  writeJson(CUSTOM_THEMES_KEY, next);
  return next;
}

export function deleteCustomTheme(name: string): Theme[] {
  const next = loadCustomThemes().filter((t) => t.name !== name);
  writeJson(CUSTOM_THEMES_KEY, next);
  return next;
}

export function saveCurrentTheme(theme: Theme): void {
  writeJson(CURRENT_THEME_KEY, theme);
}

export function loadCurrentTheme(): Theme | null {
  return validateTheme(readJson(CURRENT_THEME_KEY));
}
