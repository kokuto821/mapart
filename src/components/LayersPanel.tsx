import { useAppStore } from "../app/store";
import { CATEGORIES, CATEGORY_LABELS } from "../art/theme";
import type { PhotoSource } from "../photo/photo";

const BASES: { id: PhotoSource; label: string }[] = [
  { id: "none", label: "配色ベクター" },
  { id: "satellite", label: "衛星" },
  { id: "aerial", label: "航空写真" },
];

function Toggle({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <li className="flex items-center justify-between py-2">
      <span className="text-sm">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onToggle}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
          checked ? "bg-sky-600" : "bg-neutral-300"
        }`}
      >
        <span
          className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${
            checked ? "left-[22px]" : "left-0.5"
          }`}
        />
      </button>
    </li>
  );
}

/**
 * レイヤーシート中身: ベース切替（配色ベクター/衛星/航空写真）と
 * 重ねる要素のオンオフ（テーマの表示状態＋境界線と連動）。
 */
export function LayersPanel() {
  const theme = useAppStore((s) => s.theme);
  const toggleCategoryVisible = useAppStore((s) => s.toggleCategoryVisible);
  const boundaryVisible = useAppStore((s) => s.boundaryVisible);
  const setBoundaryVisible = useAppStore((s) => s.setBoundaryVisible);
  const photoSource = useAppStore((s) => s.photo.source);
  const setPhotoSource = useAppStore((s) => s.setPhotoSource);

  return (
    <div className="text-neutral-700">
      <section>
        <h2 className="text-sm font-semibold text-neutral-700">ベース</h2>
        <p className="mt-1 text-xs text-neutral-500">
          ベース切替（配色ベクター／衛星／航空写真）
        </p>
        <div className="mt-2 flex gap-2">
          {BASES.map((base) => (
            <button
              key={base.id}
              type="button"
              aria-pressed={photoSource === base.id}
              onClick={() => setPhotoSource(base.id)}
              className={
                photoSource === base.id
                  ? "rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white"
                  : "rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-600"
              }
            >
              {base.label}
            </button>
          ))}
        </div>
      </section>
      <section className="mt-6">
        <h2 className="text-sm font-semibold text-neutral-700">重ねる要素</h2>
        <ul className="mt-1 divide-y divide-neutral-100">
          {CATEGORIES.map((cat) => (
            <Toggle
              key={cat}
              label={CATEGORY_LABELS[cat]}
              checked={theme.visible[cat]}
              onToggle={() => toggleCategoryVisible(cat)}
            />
          ))}
          <Toggle
            label="境界線"
            checked={boundaryVisible}
            onToggle={() => setBoundaryVisible(!boundaryVisible)}
          />
        </ul>
      </section>
    </div>
  );
}
