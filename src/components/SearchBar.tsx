import { Search } from "lucide-react";

/** 上部固定の検索バー。Phase 0 では見た目のみ（検索は Phase 3）。 */
export function SearchBar() {
  return (
    <div className="absolute inset-x-3 top-3 z-20 mx-auto flex max-w-xl items-center gap-2 rounded-full bg-white/95 px-4 py-2.5 shadow-md backdrop-blur focus-within:ring-2 focus-within:ring-sky-500">
      <Search className="size-5 shrink-0 text-neutral-500" aria-hidden />
      <input
        type="search"
        placeholder="場所を検索"
        aria-label="場所を検索"
        className="w-full bg-transparent text-base outline-none placeholder:text-neutral-400"
      />
    </div>
  );
}
