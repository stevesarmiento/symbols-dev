"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { search } from "symbols-react/search";
import {
  IconClock,
  IconLine3HorizontalDecrease,
  IconMagnifyingglass,
  IconSparkles,
  IconXmark,
} from "symbols-react";

import { SearchPaletteKeys } from "@/components/SearchPaletteKeys";
import { SymbolIcon } from "@/components/SymbolIcon";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { useSearchFilterInput } from "@/hooks/use-search-filter-input";
import { SEARCH_FILTERS, symbolsInCategory } from "@/lib/search-filter-registry";
import { FILTER_TRIGGER, type SearchFilter } from "@/lib/search-filters";
import {
  CATEGORIES,
  SYMBOL_COUNT_LABEL,
  displayName,
  getSymbol,
  type SymbolMetadata,
} from "@/lib/symbols";

/** How many rows are rendered at once; typing narrows the rest into view. */
const RESULT_LIMIT = 50;
const RECENT_LIMIT = 8;
const RECENT_STORAGE_KEY = "symbols:search:recent";

/**
 * Scroll-driven fade on both edges of the results list: the top fades in once scrolled, the bottom
 * fades until the end is reached. Only applied while the list overflows, see useIsScrollable.
 */
const RESULTS_FADE_CLASS = "search-results-scroll";
/** No scrollbar; the scroll padding keeps the keyboard-selected row clear of both fades. */
const RESULTS_SCROLL_CLASS = "scrollbar-hide scroll-py-7 p-2";

const ROW_CLASS = "flex cursor-pointer items-center gap-3 rounded-2xl [&_svg]:size-[18px]";

/** Shown before anything is typed: the symbols most interfaces reach for first. */
const POPULAR: readonly SymbolMetadata[] = [
  "house",
  "magnifyingglass",
  "gearshape",
  "person",
  "heart",
  "star",
  "bell",
  "plus",
  "xmark",
  "checkmark",
  "chevron.right",
  "arrow.right",
  "square.and.arrow.up",
  "trash",
  "pencil",
  "envelope",
  "calendar",
  "folder",
  "document",
  "photo",
  "camera",
  "lock",
  "link",
  "bookmark",
  "cart",
  "creditcard",
  "globe",
  "map",
  "phone",
  "message",
  "play",
  "mic",
  "wifi",
  "bolt",
  "cloud",
  "sun.max",
  "moon",
  "paperplane",
].flatMap((name) => {
  const symbol = getSymbol(name);
  return symbol && !symbol.aliasOf ? [symbol] : [];
});

const CATEGORY_LABELS = new Map(CATEGORIES.map(({ id, label }) => [id, label]));

function CommandGroupHeading({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="shrink-0">{icon}</span>
      <span>{children}</span>
    </span>
  );
}

function Keycap({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-[22px] select-none items-center justify-center rounded border border-white/10 bg-white/5 px-2 font-sans text-[11px] font-semibold text-zinc-400">
      {children}
    </kbd>
  );
}

function ShortcutHint({ keys, label }: { keys: string[]; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1">
        {keys.map((key) => (
          <Keycap key={key}>{key}</Keycap>
        ))}
      </div>
      <span className="text-xs font-medium text-zinc-300">{label}</span>
    </div>
  );
}

/** The applied slash filter, shown at the start of the input. */
const FilterBadge = React.memo(function FilterBadge({
  filter,
  onRemove,
}: {
  filter: SearchFilter;
  onRemove: () => void;
}) {
  return (
    <span className="flex h-7 items-center gap-0.5 rounded-full bg-white/10 pl-2.5 pr-1 text-[13px] font-medium text-zinc-100">
      {filter.label}
      <button
        type="button"
        aria-label={`Remove ${filter.label} filter`}
        onClick={onRemove}
        className="flex size-5 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/10"
      >
        <IconXmark className="size-2 fill-zinc-400" />
      </button>
    </span>
  );
});

function filterRowValue(filter: SearchFilter): string {
  return `__filter__${filter.id}`;
}

/** A row in the filter picker shown while a slash draft is open. */
function FilterCommandRow({
  filter,
  onSelect,
}: {
  filter: SearchFilter;
  onSelect: (filter: SearchFilter) => void;
}) {
  return (
    <CommandItem
      value={filterRowValue(filter)}
      data-filter-id={filter.id}
      onSelect={() => onSelect(filter)}
      className={ROW_CLASS}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/[0.06]">
        {filter.symbol ? (
          <SymbolIcon name={filter.symbol} className="fill-zinc-300" />
        ) : (
          <IconLine3HorizontalDecrease className="fill-zinc-300" />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium text-zinc-100">{filter.label}</span>
        <span className="text-xs text-zinc-500">{filter.description}</span>
      </div>
      <span className="shrink-0 font-berkeley-mono text-xs text-zinc-500">
        {FILTER_TRIGGER}
        {filter.name}
      </span>
    </CommandItem>
  );
}

/** "Nature · Weather": the categories a symbol is in, leaving out the one already on the filter badge. */
function categoryLine(symbol: SymbolMetadata, withoutCategory?: string): string {
  const labels = symbol.categories.flatMap((id) => {
    const label = id === withoutCategory ? undefined : CATEGORY_LABELS.get(id);
    return label ? [label] : [];
  });
  const shown = labels.slice(0, 2).join(" · ");
  return labels.length > 2 ? `${shown} +${labels.length - 2}` : shown;
}

const SymbolCommandRow = React.memo(function SymbolCommandRow({
  symbol,
  onSelect,
  withoutCategory,
}: {
  symbol: SymbolMetadata;
  onSelect: (symbol: SymbolMetadata) => void;
  /** The applied filter's category, which would only repeat the badge on every row. */
  withoutCategory?: string;
}) {
  const categories = categoryLine(symbol, withoutCategory);

  return (
    <CommandItem value={symbol.name} onSelect={() => onSelect(symbol)} className={ROW_CLASS}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.06]">
        <SymbolIcon name={symbol.name} className="fill-zinc-100" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium text-zinc-100">{displayName(symbol)}</span>
        <span className="truncate font-berkeley-mono text-xs text-zinc-500">{symbol.name}</span>
      </div>
      {categories ? <span className="shrink-0 text-xs text-zinc-500">{categories}</span> : null}
    </CommandItem>
  );
});

/** Viewport box the palette's bar takes, plus how tall the results list can be beneath it. */
interface PaletteAnchor {
  top: number;
  left: number;
  width: number;
  height: number;
  listHeight: number;
  /** Not standing in for a bar on the page: the palette appears on its own, where the hero bar would be. */
  floating: boolean;
}

const ANCHORED_LIST_MAX_HEIGHT = 400;
/** Below this the anchored palette is too cramped; it floats instead. */
const ANCHORED_LIST_MIN_HEIGHT = 240;
/** Shortcut footer plus breathing room between the palette and the bottom of the viewport. */
const ANCHORED_SPACE_BELOW_LIST = 72;
/** Sticky header height: a bar tucked under the header is not a usable anchor. */
const ANCHORED_HEADER_CLEARANCE = 80;

/** The home hero bar's box (HeroSearch), for a palette that opens with no bar to stand in for. */
const FLOATING_BAR_WIDTH = 580;
const FLOATING_BAR_HEIGHT = 66;
const FLOATING_SIDE_MARGIN = 16;
/** A short window gets a shorter list rather than a palette that runs off the bottom. */
const FLOATING_LIST_MIN_HEIGHT = 160;

function measureAnchoredPalette(element: HTMLElement | null): PaletteAnchor | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 || rect.top < ANCHORED_HEADER_CLEARANCE) return null;

  const room = Math.floor(window.innerHeight - rect.bottom - ANCHORED_SPACE_BELOW_LIST);
  if (room < ANCHORED_LIST_MIN_HEIGHT) return null;

  return {
    top: rect.top,
    left: rect.left,
    width: rect.width,
    height: rect.height,
    listHeight: Math.min(ANCHORED_LIST_MAX_HEIGHT, room),
    floating: false,
  };
}

/** The same palette with no bar under it: centred across the page, a little above the middle. */
function measureFloatingPalette(): PaletteAnchor {
  // The layout width, so the palette does not shift when the scrollbar goes with the body lock.
  const pageWidth = document.documentElement.clientWidth;
  const width = Math.min(FLOATING_BAR_WIDTH, pageWidth - FLOATING_SIDE_MARGIN * 2);
  const tallest = FLOATING_BAR_HEIGHT + ANCHORED_LIST_MAX_HEIGHT + ANCHORED_SPACE_BELOW_LIST;
  const top = Math.max(
    ANCHORED_HEADER_CLEARANCE,
    Math.round((window.innerHeight - tallest) * 0.4),
  );
  const room = Math.floor(
    window.innerHeight - top - FLOATING_BAR_HEIGHT - ANCHORED_SPACE_BELOW_LIST,
  );

  return {
    top,
    left: Math.round((pageWidth - width) / 2),
    width,
    height: FLOATING_BAR_HEIGHT,
    listHeight: Math.max(FLOATING_LIST_MIN_HEIGHT, Math.min(ANCHORED_LIST_MAX_HEIGHT, room)),
    floating: true,
  };
}

function measurePaletteAnchor(element: HTMLElement | null): PaletteAnchor | null {
  if (typeof window === "undefined") return null;
  // Phones get the bottom drawer.
  if (!window.matchMedia("(min-width: 768px)").matches) return null;
  return measureAnchoredPalette(element) ?? measureFloatingPalette();
}

/**
 * Whether an element currently has more content than fits. The edge fade is gated on this because
 * Chrome keeps the last scroll-driven fade value when a scrolled list shrinks to fit (a long list
 * narrowed to one result), which would leave the top of a short list dimmed.
 */
function useIsScrollable(): [(element: HTMLElement | null) => void, boolean] {
  const [element, setElement] = React.useState<HTMLElement | null>(null);
  const [isScrollable, setIsScrollable] = React.useState(false);

  React.useLayoutEffect(() => {
    if (!element) return;

    const update = () => setIsScrollable(element.scrollHeight > element.clientHeight + 1);
    update();

    // The list itself keeps a fixed height; its content wrapper is what grows and shrinks.
    const observer = new ResizeObserver(update);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, [element]);

  return [setElement, isScrollable];
}

function isSameAnchor(a: PaletteAnchor | null, b: PaletteAnchor | null): boolean {
  if (a === null || b === null) return a === b;
  return (
    a.top === b.top &&
    a.left === b.left &&
    a.width === b.width &&
    a.height === b.height &&
    a.listHeight === b.listHeight &&
    a.floating === b.floating
  );
}

/**
 * Tracks where the palette goes while it is open: over the anchor element when there is a usable
 * one, otherwise floating where that bar would be. The page cannot scroll under an open dialog, so
 * only viewport and layout-width changes (resize, the scrollbar going away when the body locks)
 * can move it. The last measurement is kept while closed so the close animation still collapses
 * into the right spot.
 */
function usePaletteAnchor(element: HTMLElement | null, open: boolean): PaletteAnchor | null {
  const [anchor, setAnchor] = React.useState<PaletteAnchor | null>(() =>
    measurePaletteAnchor(element),
  );

  React.useLayoutEffect(() => {
    if (!open) return;

    const update = () => {
      const next = measurePaletteAnchor(element);
      setAnchor((prev) => (isSameAnchor(prev, next) ? prev : next));
    };

    update();
    window.addEventListener("resize", update);
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    return () => {
      window.removeEventListener("resize", update);
      observer.disconnect();
    };
  }, [element, open]);

  return anchor;
}

/** The names picked most recently, newest first, as symbols that still exist. */
function useRecentSymbols() {
  const [stored, setStored] = useLocalStorage<string[]>(RECENT_STORAGE_KEY, []);

  const recent = React.useMemo(() => {
    if (!Array.isArray(stored)) return [];
    return stored.flatMap((name) => {
      const symbol = getSymbol(name);
      return symbol && !symbol.aliasOf ? [symbol] : [];
    });
  }, [stored]);

  const remember = React.useCallback(
    (symbol: SymbolMetadata) => {
      setStored((prev) =>
        [symbol.name, ...(Array.isArray(prev) ? prev : []).filter((name) => name !== symbol.name)].slice(
          0,
          RECENT_LIMIT,
        ),
      );
    },
    [setStored],
  );

  return [recent, remember] as const;
}

const COMMAND_CLASS =
  "h-auto bg-transparent [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-zinc-500 [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-group]]:px-2 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-3";
/** The input row takes the hero bar's box: same height, same icon and text positions. */
const HERO_COMMAND_CLASS = `${COMMAND_CLASS} rounded-none [&_[cmdk-input-wrapper]]:h-[calc(var(--hero-search-height)-4px)] [&_[cmdk-input-wrapper]]:border-b-0 [&_[cmdk-input-wrapper]]:py-0 [&_[cmdk-input-wrapper]]:pl-[18px] [&_[cmdk-input-wrapper]]:pr-[22px] [&_[cmdk-input-wrapper]>svg]:mr-[18px] [&_[cmdk-input-wrapper]>svg]:size-5`;

const FILTER_HEADING_ICON = <IconLine3HorizontalDecrease className="size-3 fill-current" />;

/** Shortcut legend under the palette. Nothing in it changes, so it is one element for good. */
const SHORTCUT_HINTS = (
  <>
    <ShortcutHint keys={[FILTER_TRIGGER]} label="Filter" />
    <ShortcutHint keys={["↑", "↓"]} label="List" />
    <ShortcutHint keys={["Enter"]} label="Select" />
    <ShortcutHint keys={["Esc"]} label="Close" />
  </>
);

interface PaletteResultsProps {
  /** An open slash draft and the filters it matches, while one is being typed. */
  picking: { draft: string; matches: SearchFilter[] } | null;
  activeFilter: SearchFilter | null;
  /** What to search for, already trimmed. */
  term: string;
  recentSymbols: readonly SymbolMetadata[];
  onSelectSymbol: (symbol: SymbolMetadata) => void;
  onApplyFilter: (filter: SearchFilter) => void;
  /** Told the first row's value whenever the list becomes a different list. */
  onFirstRow: (value: string) => void;
}

/**
 * The rows under the input. Memoised on what it shows, so a keystroke redraws it once, when the
 * term it searches for has caught up, and not again for the input's own re-render.
 */
const PaletteResults = React.memo(function PaletteResults({
  picking,
  activeFilter,
  term,
  recentSymbols,
  onSelectSymbol,
  onApplyFilter,
  onFirstRow,
}: PaletteResultsProps) {
  /** Symbols for the applied slash filter, narrowed by the term. `total` is null when only the best matches are known. */
  const filterResults = React.useMemo(() => {
    if (!activeFilter) return null;
    if (!term) {
      const all = symbolsInCategory(activeFilter.category);
      return { symbols: all.slice(0, RESULT_LIMIT), total: all.length as number | null };
    }
    const found = search(term, { limit: RESULT_LIMIT, category: activeFilter.category });
    return { symbols: found, total: found.length < RESULT_LIMIT ? found.length : null };
  }, [activeFilter, term]);

  const searchResults = React.useMemo(
    () => (!activeFilter && term ? search(term, { limit: RESULT_LIMIT }) : []),
    [activeFilter, term],
  );

  const popularSymbols = React.useMemo(() => {
    const recentNames = new Set(recentSymbols.map((symbol) => symbol.name));
    return POPULAR.filter((symbol) => !recentNames.has(symbol.name));
  }, [recentSymbols]);

  // A new list starts with its best match highlighted. Left to itself the highlight stays on a
  // row that is in both the old list and the new one, wherever it now ranks, and Enter picks that.
  const firstRow = picking
    ? picking.matches[0]
      ? filterRowValue(picking.matches[0])
      : ""
    : activeFilter
      ? (filterResults?.symbols[0]?.name ?? "")
      : term
        ? (searchResults[0]?.name ?? "")
        : ((recentSymbols[0] ?? popularSymbols[0])?.name ?? "");
  const listKey = picking ? `${FILTER_TRIGGER}${picking.draft}` : `${activeFilter?.id ?? ""}\n${term}`;
  React.useLayoutEffect(() => {
    onFirstRow(firstRow);
  }, [firstRow, listKey, onFirstRow]);

  if (picking) {
    if (picking.matches.length === 0) {
      return (
        <CommandEmpty>
          No filter matches {FILTER_TRIGGER}
          {picking.draft.trim()}
        </CommandEmpty>
      );
    }
    return (
      <CommandGroup
        heading={<CommandGroupHeading icon={FILTER_HEADING_ICON}>Filters</CommandGroupHeading>}
      >
        {picking.matches.map((filter) => (
          <FilterCommandRow key={filter.id} filter={filter} onSelect={onApplyFilter} />
        ))}
      </CommandGroup>
    );
  }

  if (activeFilter && filterResults) {
    const shown = filterResults.symbols.length;
    if (shown === 0) {
      return (
        <CommandEmpty>
          {term
            ? `Nothing in ${activeFilter.label} matches “${term}”.`
            : `${activeFilter.label} is empty.`}
        </CommandEmpty>
      );
    }

    const { total } = filterResults;
    const count =
      total === null
        ? ` · best ${shown} matches`
        : total > shown
          ? ` · showing ${shown} of ${total.toLocaleString("en-US")}, type to narrow`
          : ` · ${total}`;

    return (
      <CommandGroup
        heading={
          <CommandGroupHeading icon={FILTER_HEADING_ICON}>
            {activeFilter.label}
            {count}
          </CommandGroupHeading>
        }
      >
        {filterResults.symbols.map((symbol) => (
          <SymbolCommandRow
            key={symbol.name}
            symbol={symbol}
            onSelect={onSelectSymbol}
            withoutCategory={activeFilter.category}
          />
        ))}
      </CommandGroup>
    );
  }

  if (term) {
    if (searchResults.length === 0) {
      return (
        <CommandEmpty>
          <span className="block text-zinc-300">No symbols match “{term}”.</span>
          <span className="mt-1 block text-xs text-zinc-500">
            Try what it means, like “delete” or “settings”, or type {FILTER_TRIGGER} to browse a
            category.
          </span>
        </CommandEmpty>
      );
    }
    return (
      <CommandGroup
        heading={
          <CommandGroupHeading icon={<IconMagnifyingglass className="size-3 fill-current" />}>
            Search results
          </CommandGroupHeading>
        }
      >
        {searchResults.map((symbol) => (
          <SymbolCommandRow key={symbol.name} symbol={symbol} onSelect={onSelectSymbol} />
        ))}
      </CommandGroup>
    );
  }

  if (recentSymbols.length === 0 && popularSymbols.length === 0) {
    return <CommandEmpty>Start typing to search.</CommandEmpty>;
  }

  return (
    <>
      {recentSymbols.length > 0 && (
        <CommandGroup
          heading={
            <CommandGroupHeading icon={<IconClock className="size-3 fill-current" />}>
              Recent searches
            </CommandGroupHeading>
          }
        >
          {recentSymbols.map((symbol) => (
            <SymbolCommandRow key={symbol.name} symbol={symbol} onSelect={onSelectSymbol} />
          ))}
        </CommandGroup>
      )}
      {popularSymbols.length > 0 && (
        <CommandGroup
          heading={
            <CommandGroupHeading icon={<IconSparkles className="size-3 fill-current" />}>
              Popular
            </CommandGroupHeading>
          }
        >
          {popularSymbols.map((symbol) => (
            <SymbolCommandRow key={symbol.name} symbol={symbol} onSelect={onSelectSymbol} />
          ))}
        </CommandGroup>
      )}
    </>
  );
});

interface PaletteCommandProps {
  /** `hero`: the input stands in for the hero bar and the list grows out of it. `drawer`: phones. */
  variant: "hero" | "drawer";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  /** Text the palette starts with. Read once on mount. */
  initialQuery: string;
  /** Height of the results list (hero only). */
  listHeight?: number;
}

/**
 * The input and its results. Everything typed lives here, below the dialog, so a keystroke
 * re-renders the input and (once) the results, and nothing of the dialog around them. It unmounts
 * when the dialog has closed, so every open starts empty.
 */
function PaletteCommand({
  variant,
  open,
  onOpenChange,
  inputRef,
  initialQuery,
  listHeight,
}: PaletteCommandProps) {
  const router = useRouter();
  const {
    input,
    state: inputState,
    setInput,
    applyFilter,
    clearFilter,
  } = useSearchFilterInput(SEARCH_FILTERS, initialQuery);
  const activeFilter = inputState.mode === "filtered" ? inputState.filter : null;
  const picking = inputState.mode === "picking" ? inputState : null;
  // Results follow the typing a beat behind, so a fast typist never waits on a search.
  const term = React.useDeferredValue(
    inputState.mode === "picking" ? "" : inputState.term,
  ).trim();
  const [listRef, isListScrollable] = useIsScrollable();
  const listClassName = isListScrollable
    ? `${RESULTS_SCROLL_CLASS} ${RESULTS_FADE_CLASS}`
    : RESULTS_SCROLL_CLASS;
  const [recentSymbols, rememberSymbol] = useRecentSymbols();
  // The highlighted row, held here so a new list can move it back to its first row.
  const [selectedRow, setSelectedRow] = React.useState("");

  const removeFilter = React.useCallback(() => {
    clearFilter();
    // The badge's own remove button goes away with it; typing carries on in the input.
    inputRef.current?.focus();
  }, [clearFilter, inputRef]);

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    // Backspace on an empty input removes the badge, like deleting one more character.
    if (event.key === "Backspace" && activeFilter && input === "") {
      event.preventDefault();
      removeFilter();
      return;
    }
    // Tab completes the highlighted filter, same as Enter.
    if (event.key === "Tab" && !event.shiftKey && picking) {
      const highlighted = event.currentTarget
        .closest("[cmdk-root]")
        ?.querySelector<HTMLElement>('[cmdk-item][aria-selected="true"][data-filter-id]');
      const filter = picking.matches.find((match) => match.id === highlighted?.dataset.filterId);
      if (filter) {
        event.preventDefault();
        applyFilter(filter);
      }
    }
  }

  const handleSelectSymbol = React.useCallback(
    (symbol: SymbolMetadata) => {
      rememberSymbol(symbol);
      onOpenChange(false);
      router.push(`/icon/${symbol.component}`);
    },
    [onOpenChange, rememberSymbol, router],
  );

  const filterBadge = activeFilter ? (
    <FilterBadge filter={activeFilter} onRemove={removeFilter} />
  ) : null;

  const results = (
    <PaletteResults
      picking={picking}
      activeFilter={activeFilter}
      term={term}
      recentSymbols={recentSymbols}
      onSelectSymbol={handleSelectSymbol}
      onApplyFilter={applyFilter}
      onFirstRow={setSelectedRow}
    />
  );

  if (variant === "drawer") {
    return (
      <Command
        shouldFilter={false}
        value={selectedRow}
        onValueChange={setSelectedRow}
        className={COMMAND_CLASS}
      >
        <CommandInput
          ref={inputRef}
          placeholder={activeFilter ? `Search in ${activeFilter.label}` : "Search symbols..."}
          value={input}
          onValueChange={setInput}
          onKeyDown={handleInputKeyDown}
          startAdornment={filterBadge}
          // 16px, so iOS does not zoom the page when the input takes focus.
          className="h-12 text-base"
        />
        <CommandList ref={listRef} className={`h-[400px] max-h-[400px] ${listClassName}`}>
          {results}
        </CommandList>
      </Command>
    );
  }

  // Input metrics mirror HeroSearch; keep the two in sync.
  return (
    <Command
      shouldFilter={false}
      value={selectedRow}
      onValueChange={setSelectedRow}
      className={HERO_COMMAND_CLASS}
    >
      <CommandInput
        ref={inputRef}
        placeholder={
          activeFilter
            ? `Search in ${activeFilter.label}`
            : `Search ${SYMBOL_COUNT_LABEL} symbols by name or meaning`
        }
        value={input}
        onValueChange={setInput}
        onKeyDown={handleInputKeyDown}
        startAdornment={filterBadge}
        className="h-full py-0 text-[17px]"
        endAdornment={<SearchPaletteKeys open={open} />}
      />

      <div className="hero-search-palette-body">
        {/* clip, not hidden: cmdk scrolls the selected row into view while this is still
            collapsed, and a hidden box would take that scroll and stay offset. */}
        <div className="min-h-0 overflow-clip">
          {/* Divider lives outside the list so the scroll fade does not take it with it. */}
          <div className="border-t border-zinc-800">
            <CommandList
              ref={listRef}
              className={listClassName}
              style={{ height: listHeight, maxHeight: listHeight }}
            >
              {results}
            </CommandList>
          </div>
        </div>
      </div>
    </Command>
  );
}

interface SymbolSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * When set (and it fits), the palette opens in place of this element, same position and width,
   * and grows downward out of it. Without one it is the same palette, floating over the page.
   */
  anchorElement?: HTMLElement | null;
  /** Text the palette starts with the first time it opens. */
  initialQuery?: string;
}

export function SymbolSearchDialog({
  open,
  onOpenChange,
  anchorElement = null,
  initialQuery = "",
}: SymbolSearchDialogProps) {
  const anchor = usePaletteAnchor(anchorElement, open);
  const inputRef = React.useRef<HTMLInputElement>(null);
  // The palette's contents remount on every open; only the first one starts on the given text.
  const [firstQuery, setFirstQuery] = React.useState(initialQuery);

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) setFirstQuery("");
      onOpenChange(nextOpen);
    },
    [onOpenChange],
  );

  // Home hero: the palette takes the hero bar's exact box (so the bar appears to become the input)
  // and the results grow out of it. With no usable bar it is the same palette at the hero bar's
  // size, appearing over the page.
  if (anchor) {
    return (
      <DialogPrimitive.Root open={open} onOpenChange={handleOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 motion-reduce:animate-none" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            // The dialog content is only a positioned wrapper: the visible box is the first child,
            // and the shortcut legend sits below it, outside the box.
            className="hero-search-palette fixed z-50 block outline-none"
            data-floating={anchor.floating ? "" : undefined}
            // Opened with a badge already applied, the first focusable thing is the badge's remove
            // button; the palette is for typing, so focus always starts in the input.
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              inputRef.current?.focus();
            }}
            style={
              {
                top: anchor.top,
                left: anchor.left,
                width: anchor.width,
                "--hero-search-height": `${anchor.height}px`,
              } as React.CSSProperties
            }
          >
            <DialogPrimitive.Title className="sr-only">Search symbols</DialogPrimitive.Title>
            <div className="hero-search-palette-box overflow-hidden rounded-[calc(var(--hero-search-height)/2)] border-2 border-zinc-800 bg-zinc-950 shadow-xl shadow-black/60">
              <PaletteCommand
                variant="hero"
                open={open}
                onOpenChange={handleOpenChange}
                inputRef={inputRef}
                initialQuery={firstQuery}
                listHeight={anchor.listHeight}
              />
            </div>
            {/* Spread across the box's width, inset to line up with the search icon and the Esc keycap. */}
            <div className="hero-search-palette-legend mt-3 flex items-center justify-between px-5">
              {SHORTCUT_HINTS}
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    );
  }

  // Phones: the bottom drawer.
  return (
    <Drawer open={open} onOpenChange={handleOpenChange}>
      <DrawerContent
        aria-describedby={undefined}
        className="rounded-t-[24px] border-zinc-800 bg-zinc-950 p-0"
      >
        <DrawerTitle className="sr-only">Search symbols</DrawerTitle>
        <PaletteCommand
          variant="drawer"
          open={open}
          onOpenChange={handleOpenChange}
          inputRef={inputRef}
          initialQuery={firstQuery}
        />
      </DrawerContent>
    </Drawer>
  );
}
