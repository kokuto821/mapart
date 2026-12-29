import { beforeEach, describe, expect, it } from "vitest";
import {
  deleteCustomTheme,
  loadCurrentTheme,
  loadCustomThemes,
  saveCurrentTheme,
  saveCustomTheme,
} from "../src/art/storage";
import { DEFAULT_THEME } from "../src/art/theme";

beforeEach(() => {
  localStorage.clear();
});

describe("カスタムテーマ保存［正常系］", () => {
  it("名前を付けて保存するとき、一覧から読み戻せる", () => {
    const theme = { ...DEFAULT_THEME, name: "わたしの北欧" };
    saveCustomTheme(theme);
    const loaded = loadCustomThemes();
    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.name).toBe("わたしの北欧");
    expect(loaded[0]?.colors).toEqual(theme.colors);
  });

  it("同じ名前で保存し直すとき、上書きされて1件になる", () => {
    saveCustomTheme({ ...DEFAULT_THEME, name: "自作" });
    saveCustomTheme({
      ...DEFAULT_THEME,
      name: "自作",
      colors: { ...DEFAULT_THEME.colors, water: "#000001" },
    });
    const loaded = loadCustomThemes();
    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.colors.water).toBe("#000001");
  });

  it("削除するとき、一覧から消える", () => {
    saveCustomTheme({ ...DEFAULT_THEME, name: "自作" });
    deleteCustomTheme("自作");
    expect(loadCustomThemes()).toEqual([]);
  });

  it("現在のテーマを保存するとき、読み戻せる", () => {
    saveCurrentTheme({ ...DEFAULT_THEME, name: "夕焼け風" });
    expect(loadCurrentTheme()?.name).toBe("夕焼け風");
  });
});

describe("カスタムテーマ保存［異常系］", () => {
  it("保存データが壊れているとき、空一覧になる", () => {
    localStorage.setItem("mapart:custom-themes", "{broken json");
    expect(loadCustomThemes()).toEqual([]);
  });

  it("不正なテーマが混ざっているとき、それだけ除外される", () => {
    localStorage.setItem(
      "mapart:custom-themes",
      JSON.stringify([
        { name: "壊れ", colors: {}, visible: {} },
        DEFAULT_THEME,
      ]),
    );
    const loaded = loadCustomThemes();
    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.name).toBe("北欧");
  });

  it("現在のテーマが未保存のとき、nullになる", () => {
    expect(loadCurrentTheme()).toBeNull();
  });
});
