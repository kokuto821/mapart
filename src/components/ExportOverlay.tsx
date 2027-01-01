import { useAppStore } from "../app/store";

/** PNG書き出し中の全画面オーバーレイ（シートのtransform外、ルートに置く）。 */
export function ExportOverlay() {
  const exporting = useAppStore((s) => s.exporting);
  if (!exporting) return null;
  return (
    <div
      role="status"
      className="absolute inset-0 z-[90] flex items-center justify-center bg-[#f2efe9]/95 px-6 text-center text-sm font-semibold text-neutral-700"
    >
      {exporting}
    </div>
  );
}
