import {
  Building2,
  Camera,
  Droplets,
  LandPlot,
  Palette,
  Route,
  Satellite,
  TrainFront,
  TreePine,
  Type,
} from "lucide-react";
import { useAppStore } from "../app/store";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "../art/theme";
import type { PhotoSource } from "../photo/photo";

const BASES = [
  { id: "none", label: "配色ベクター", Icon: Palette },
  { id: "satellite", label: "衛星", Icon: Satellite },
  { id: "aerial", label: "航空写真", Icon: Camera },
] as const satisfies readonly {
  id: PhotoSource;
  label: string;
  Icon: unknown;
}[];

const CATEGORY_ICONS: Record<Category, typeof Droplets> = {
  background: LandPlot,
  water: Droplets,
  green: TreePine,
  road: Route,
  building: Building2,
  rail: TrainFront,
  label: Type,
};

function Chip({
  label,
  checked,
  color,
  Icon,
  onToggle,
}: {
  label: string;
  checked: boolean;
  color?: string;
  Icon: typeof Droplets;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`flex h-9 shrink-0 snap-start items-center gap-1.5 rounded-full border px-3 text-xs leading-none font-semibold transition-colors ${
        checked
          ? "border-transparent bg-sky-600 text-white"
          : "border-neutral-300 text-neutral-600"
      }`}
    >
      <Icon className="size-4" aria-hidden />
      {color && (
        <span
          className="size-3 rounded-full border border-black/10"
          style={{ backgroundColor: color }}
          aria-hidden
        />
      )}
      {label}
    </button>
  );
}

/**
 * レイヤーシート中身: ベース切替（アイコンカード）と
 * 重ねる要素のオンオフ（アイコンチップ、テーマ表示状態＋境界線と連動）。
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
        <h2 className="text-sm font-semibold">ベース</h2>
        <div className="-mx-1 mt-2 flex snap-x gap-2 overflow-x-auto px-1 py-1">
          {BASES.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              aria-label={label}
              aria-pressed={photoSource === id}
              onClick={() => setPhotoSource(id)}
              className={`flex w-28 shrink-0 snap-start flex-col items-center gap-1 rounded-2xl border px-3 py-3 transition-colors ${
                photoSource === id
                  ? "border-transparent bg-sky-600 text-white"
                  : "border-neutral-300 text-neutral-600"
              }`}
            >
              <Icon className="size-7" aria-hidden />
              <span className="text-xs font-semibold">{label}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="mt-5">
        <h2 className="text-sm font-semibold">重ねる要素</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <Chip
              key={cat}
              label={CATEGORY_LABELS[cat]}
              Icon={CATEGORY_ICONS[cat]}
              color={theme.colors[cat]}
              checked={theme.visible[cat]}
              onToggle={() => toggleCategoryVisible(cat)}
            />
          ))}
          <Chip
            label="境界線"
            Icon={LandPlot}
            checked={boundaryVisible}
            onToggle={() => setBoundaryVisible(!boundaryVisible)}
          />
        </div>
      </section>
    </div>
  );
}
