"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { IconCursorarrowRays, IconMagnifyingglass } from "symbols-react";

import { TextShimmer } from "@/components/ui/text-shimmer";
import { BROWSABLE, SYMBOL_COUNT_LABEL } from "@/lib/symbols";

const loadDialog = () => import("./SymbolSearchDialog");

// The palette carries the search index, so it loads on its own once the page is up.
const SymbolSearchDialog = dynamic(() => loadDialog().then((m) => m.SymbolSearchDialog), {
  ssr: false,
});

/** Entry animations still running on the element or anything above it (the page fades and scales in). */
function runningEntryAnimations(element: Element): Animation[] {
  const running: Animation[] = [];
  for (let node: Element | null = element; node; node = node.parentElement) {
    for (const animation of node.getAnimations()) {
      if (animation.effect?.getComputedTiming().iterations !== Infinity) running.push(animation);
    }
  }
  return running;
}

interface HeroSearchProps {
  /** A search carried in the URL: the palette opens on it. */
  initialQuery?: string;
}

/** The key that opens the palette from anywhere on the page. Inside the palette it starts a filter. */
const OPEN_KEY = "/";

/** Typing "/" into a field is typing, and a dialog that is already open keeps the keyboard. */
function isTypingOrInDialog(target: EventTarget | null): boolean {
  if (target instanceof HTMLElement) {
    if (target.isContentEditable || target.closest("input, textarea, select")) return true;
  }
  return document.querySelector('[role="dialog"][data-state="open"]') !== null;
}

/**
 * The home page's search bar. It is a button: clicking it or pressing "/" opens the search palette
 * in its place, so the bar appears to become the input. Bar metrics mirror the palette's input in
 * SymbolSearchDialog and the keycap in SearchPaletteKeys; keep them in sync.
 */
export function HeroSearch({ initialQuery = "" }: HeroSearchProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  // Stays mounted after the first open so the palette can play its close animation.
  const [hasOpened, setHasOpened] = React.useState(false);
  const [barElement, setBarElement] = React.useState<HTMLButtonElement | null>(null);

  const preloadDialog = React.useCallback(() => {
    void loadDialog();
  }, []);

  const openSearch = React.useCallback(() => {
    preloadDialog();
    setHasOpened(true);
    setOpen(true);
  }, [preloadDialog]);

  React.useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key !== OPEN_KEY || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.defaultPrevented || isTypingOrInDialog(event.target)) return;
      // The key opens the palette; it is not its first character.
      event.preventDefault();
      openSearch();
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [openSearch]);

  // Fetch the palette while the page is idle, so the first "/" opens at once.
  React.useEffect(() => {
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(preloadDialog, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(preloadDialog, 1200);
    return () => window.clearTimeout(id);
  }, [preloadDialog]);

  // A search in the URL opens the palette, once the bar has settled where the palette will sit.
  React.useEffect(() => {
    if (!initialQuery || !barElement) return;

    let cancelled = false;
    const settled = runningEntryAnimations(barElement).map((animation) => animation.finished);
    void Promise.allSettled(settled).then(() => {
      if (!cancelled) openSearch();
    });
    return () => {
      cancelled = true;
    };
  }, [barElement, initialQuery, openSearch]);

  const handleRandomIcon = React.useCallback(() => {
    const randomIcon = BROWSABLE[Math.floor(Math.random() * BROWSABLE.length)];
    router.push(`/icon/${randomIcon.component}`);
  }, [router]);

  return (
    <div className="mx-auto w-full max-w-[580px]">
      <div className="group relative">
        <div className="pointer-events-none absolute inset-y-0 left-5 flex items-center">
          <IconMagnifyingglass className="size-5 fill-zinc-500 transition-colors group-hover:fill-zinc-400" />
        </div>
        <button
          ref={setBarElement}
          type="button"
          onClick={openSearch}
          onMouseEnter={preloadDialog}
          onFocus={preloadDialog}
          aria-haspopup="dialog"
          aria-keyshortcuts={OPEN_KEY}
          className="h-[66px] w-full cursor-pointer rounded-full border-2 border-zinc-800 bg-zinc-950 pl-14 pr-[60px] text-left text-zinc-500 ring-white/5 transition-[box-shadow,border-color,background-color] hover:ring-4 focus:outline-none focus-visible:ring-4 motion-reduce:transition-none"
        >
          <span className="block truncate text-[15px] md:text-[17px]">
            Search {SYMBOL_COUNT_LABEL} symbols by name or meaning
          </span>
        </button>
        <kbd className="pointer-events-none absolute right-6 top-1/2 flex size-6 -translate-y-1/2 select-none items-center justify-center rounded-sm bg-white/10 font-sans text-xs font-medium text-zinc-400">
          {OPEN_KEY}
        </kbd>
      </div>

      <button
        type="button"
        onClick={handleRandomIcon}
        className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 font-mono transition-all duration-150 hover:scale-105 active:scale-[0.98]"
      >
        <IconCursorarrowRays className="size-3.5 fill-white/50" />
        <TextShimmer className="text-xs">I&apos;m Feeling Lucky</TextShimmer>
      </button>

      {hasOpened && (
        <SymbolSearchDialog
          open={open}
          onOpenChange={setOpen}
          anchorElement={barElement}
          initialQuery={initialQuery}
        />
      )}
    </div>
  );
}
