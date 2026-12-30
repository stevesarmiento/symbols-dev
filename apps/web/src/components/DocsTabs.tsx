"use client";

import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";

import { HOME_NAV_HEIGHT } from "@/components/HomeNavBar";

export interface DocsTab {
  id: string;
  label: string;
  content: React.ReactNode;
}

/** Distance from the viewport top at which the bar sticks: just under the site nav. */
const STICKY_TOP = HOME_NAV_HEIGHT;

/**
 * The docs' sections as tabs under a bar that stays in view. Every panel is rendered up front and
 * the inactive ones are hidden, so switching is instant and the server still sends all of it. The
 * open tab is mirrored to `?tab=` so a link can point at one; the old `#section` links open their
 * tab too. An underline slides between the tabs.
 */
export function DocsTabs({ tabs }: { tabs: readonly DocsTab[] }) {
  const first = tabs[0]?.id ?? "";
  const [active, setActive] = React.useState(first);
  const [stuck, setStuck] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const sentinelRef = React.useRef<HTMLDivElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const indicatorRef = React.useRef<HTMLSpanElement>(null);

  // The bar is stuck once the line just above it has passed under the site nav.
  React.useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) setStuck(!entry.isIntersecting && entry.boundingClientRect.top <= STICKY_TOP);
      },
      { rootMargin: `-${STICKY_TOP}px 0px 0px 0px`, threshold: 0 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  // The page is static, so the server cannot know which tab a link asks for: it opens after hydration.
  React.useEffect(() => {
    const wanted =
      new URLSearchParams(window.location.search).get("tab") ?? window.location.hash.slice(1);
    if (wanted && wanted !== first && tabs.some((tab) => tab.id === wanted)) setActive(wanted);
    // Mount only: later changes come from `select`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const select = React.useCallback(
    (id: string) => {
      setActive(id);
      const url = new URL(window.location.href);
      url.hash = "";
      if (id === first) url.searchParams.delete("tab");
      else url.searchParams.set("tab", id);
      window.history.replaceState(window.history.state, "", url);
      // When the bar is stuck, the reader is somewhere down the old panel: bring the new one's top into view.
      const root = rootRef.current;
      if (root && root.getBoundingClientRect().top < STICKY_TOP) {
        window.scrollTo({ top: window.scrollY + root.getBoundingClientRect().top - STICKY_TOP });
      }
    },
    [first],
  );

  // The underline sits under the open tab. It is placed on the element, and the first placement
  // skips the slide so it does not fly in from the left when the page loads.
  const placed = React.useRef(false);
  const placeIndicator = React.useCallback(() => {
    const indicator = indicatorRef.current;
    const tab = listRef.current?.querySelector<HTMLElement>('[role="tab"][data-state="active"]');
    if (!indicator || !tab) return;
    if (!placed.current) indicator.style.transition = "none";
    indicator.style.width = `${tab.offsetWidth}px`;
    indicator.style.translate = `${tab.offsetLeft}px 0`;
    indicator.style.opacity = "1";

    // On a narrow screen the tabs scroll sideways: keep the open one in view.
    const strip = tab.closest<HTMLElement>("[data-tab-strip]");
    if (strip) {
      const left = tab.offsetLeft;
      const right = left + tab.offsetWidth;
      const target =
        left < strip.scrollLeft
          ? left
          : right > strip.scrollLeft + strip.clientWidth
            ? right - strip.clientWidth
            : null;
      if (target !== null) {
        strip.scrollTo({ left: target, behavior: placed.current ? "smooth" : "instant" });
      }
    }

    if (!placed.current) {
      placed.current = true;
      // Read a layout value so the unanimated placement is committed before the slide is restored.
      void indicator.offsetWidth;
      indicator.style.transition = "";
    }
  }, []);

  React.useLayoutEffect(placeIndicator, [active, placeIndicator]);

  // Labels change width when the fonts arrive and when the open tab's weight changes.
  React.useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = new ResizeObserver(placeIndicator);
    observer.observe(list);
    for (const tab of list.querySelectorAll('[role="tab"]')) observer.observe(tab);
    return () => observer.disconnect();
  }, [placeIndicator]);

  return (
    <TabsPrimitive.Root ref={rootRef} value={active} onValueChange={select}>
      <div ref={sentinelRef} aria-hidden="true" className="h-px" />
      <div data-stuck={stuck ? "" : undefined} className="sticky z-30" style={{ top: STICKY_TOP }}>
        {/*
          At rest the bar is only its tabs on the page. Once it is stuck over content it takes the
          site nav's backing and a rule, across the whole window rather than the page column.
        */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 border-b transition-colors duration-200 motion-reduce:transition-none ${
            stuck ? "border-white/10 bg-zinc-950/70 backdrop-blur-sm" : "border-transparent bg-transparent"
          }`}
        />
        <div data-tab-strip="" className="scrollbar-hide overflow-x-auto">
          <TabsPrimitive.List
            ref={listRef}
            aria-label="Docs sections"
            className="relative flex w-max flex-row gap-6"
          >
            {tabs.map((tab) => (
              <TabsPrimitive.Trigger
                key={tab.id}
                value={tab.id}
                className="relative z-10 inline-flex cursor-pointer items-center justify-center whitespace-nowrap py-[19px] text-[15px] font-normal leading-none tracking-wide text-zinc-400 transition-[color,font-weight] duration-150 ease-out hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 motion-reduce:transition-none data-[state=active]:font-medium data-[state=active]:text-white"
              >
                {tab.label}
              </TabsPrimitive.Trigger>
            ))}
            <span
              ref={indicatorRef}
              aria-hidden="true"
              className="absolute bottom-0 left-0 h-0.5 bg-white opacity-0 transition-[translate,width] duration-200 ease-out motion-reduce:transition-none"
            />
          </TabsPrimitive.List>
        </div>
      </div>

      {tabs.map((tab) => (
        <TabsPrimitive.Content
          key={tab.id}
          value={tab.id}
          forceMount
          // Its own stacking context: whatever layering a section uses inside stays under the stuck bar.
          className="isolate pt-8 focus-visible:outline-none data-[state=inactive]:hidden"
        >
          {tab.content}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  );
}
