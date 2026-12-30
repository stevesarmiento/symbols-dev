'use client'

import { Suspense, useDeferredValue, useEffect, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useInView } from "react-intersection-observer";
import { search } from "symbols-react/search";

import IconsList from "@/components/IconsList";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { BROWSABLE, CATEGORIES, isCategory } from "@/lib/symbols";

const ICONS_PER_PAGE = 60;

type CategoryFilterId = string;

const CATEGORY_COUNTS = (() => {
  const counts: Record<string, number> = {};
  for (const symbol of BROWSABLE) {
    for (const id of symbol.categories) counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
})();

function DashboardContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const searchFromUrl = searchParams.get("search") ?? "";
  // Typing stays responsive: the grid catches up when the keystrokes pause.
  const deferredSearch = useDeferredValue(searchFromUrl);
  const rawCategoryFromUrl = searchParams.get("category");
  const categoryFromUrl: CategoryFilterId = isCategory(rawCategoryFromUrl) ? rawCategoryFromUrl : "all";

  const [selectedCategoryId, setSelectedCategoryId] = useState<CategoryFilterId>(
    categoryFromUrl,
  );
  const [page, setPage] = useState(1);

  const { ref, inView } = useInView({ threshold: 0, rootMargin: "200px" });

  useEffect(() => {
    setSelectedCategoryId(categoryFromUrl);
  }, [categoryFromUrl]);

  useEffect(() => {
    setPage(1);
  }, [deferredSearch, selectedCategoryId]);

  const filteredIcons = useMemo(() => {
    const query = deferredSearch.trim();
    const category = selectedCategoryId === "all" ? undefined : selectedCategoryId;

    // Ranked by how well each symbol matches, by name or by meaning.
    if (query) return search(query, { category, limit: BROWSABLE.length });
    return category ? BROWSABLE.filter((symbol) => symbol.categories.includes(category)) : BROWSABLE;
  }, [deferredSearch, selectedCategoryId]);

  const visibleIcons = useMemo(() => filteredIcons.slice(0, page * ICONS_PER_PAGE), [filteredIcons, page]);

  const hasMore = visibleIcons.length < filteredIcons.length;

  useEffect(() => {
    if (inView && hasMore) setPage((p) => p + 1);
  }, [hasMore, inView]);

  function replaceParams(next: { search?: string; category?: CategoryFilterId }) {
    const params = new URLSearchParams();

    const search = next.search ?? searchFromUrl;
    const category = next.category ?? selectedCategoryId;

    const normalizedSearch = search.trim();
    if (normalizedSearch) params.set("search", normalizedSearch);
    if (category !== "all") params.set("category", category);

    const qs = params.toString();
    // The History API updates useSearchParams without asking the server for the page again.
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  }

  function handleCategoryChange(next: string) {
    const nextCategory = isCategory(next) ? next : "all";
    setSelectedCategoryId(nextCategory);
    replaceParams({ category: nextCategory });
  }

  return (
    <div className="mx-auto w-full pl-4 h-full">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr] h-full">
        <aside className="hidden lg:block">
          <div className="sticky top-16">
            <div className="">
              <ScrollArea className="max-h-[calc(100dvh-16rem)] pt-4">
                <button
                  type="button"
                  onClick={() => handleCategoryChange("all")}
                  className={cn(
                    "w-full rounded-lg px-3 py-2 text-left text-sm transition-colors",
                    selectedCategoryId === "all"
                      ? "bg-white/5 text-white"
                      : "text-white/30 hover:bg-white/5 hover:text-white",
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span>All</span>
                    <span className="tabular-nums text-xs text-white/60">
                      {BROWSABLE.length.toLocaleString()}
                    </span>
                  </span>
                </button>

                <div className="mt-2 space-y-1">
                  {CATEGORIES.map((category) => (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => handleCategoryChange(category.id)}
                      className={cn(
                        "w-full rounded-lg px-3 py-2 text-left text-sm transition-colors",
                        selectedCategoryId === category.id
                          ? "bg-white/5 text-white"
                          : "text-white/30 hover:bg-white/5 hover:text-white",
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span>{category.label}</span>
                        <span className="tabular-nums text-xs text-white/60">
                          {(CATEGORY_COUNTS[category.id] ?? 0).toLocaleString()}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </ScrollArea>
            </div>
          </div>
        </aside>

        <main className="min-w-0 border-l border-white/5">
          <div className="hide-scrollbar">
            <IconsList filteredIcons={visibleIcons} loadMoreRef={ref} />
            {!hasMore && filteredIcons.length > 0 && (
              <div className="py-10 text-center text-xs text-white/50">
                End of results.
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="p-6 text-white/60">Loading…</div>}>
      <DashboardContent />
    </Suspense>
  );
}