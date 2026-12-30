"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";

import { ComposePanel } from "@/components/ComposePanel";
import { IconDetailActions } from "@/components/IconDetailActions";
import { IconDisplay } from "@/components/IconDisplay";
import { SymbolIcon } from "@/components/SymbolIcon";
import {
  bookmarkKey,
  compositionFromParams,
  compositionSnippet,
  compositionToQuery,
  compositionUsage,
  isComposed,
  sanitizeComposition,
  type Composition,
} from "@/lib/composition";
import { composedComponentCode } from "@/lib/svg-code";
import type { SymbolMetadata } from "@/lib/symbols";

// How long to wait after the last change before writing the composition to the URL.
const URL_SYNC_DELAY_MS = 250;

interface IconWorkbenchProps {
  symbol: SymbolMetadata;
  /** The icon as a standalone component, shown until something is composed onto it. */
  componentCode: string;
  /** The page's query string when it was requested, holding any composition. */
  initialQuery: string;
}

export function IconWorkbench({ symbol, componentCode, initialQuery }: IconWorkbenchProps) {
  const pathname = usePathname();
  const previewRef = useRef<HTMLDivElement>(null);

  // Held here, so a change redraws the icon and its code and nothing else on the page.
  const [composition, setComposition] = useState(() =>
    compositionFromParams(symbol, new URLSearchParams(initialQuery)),
  );
  const handleChange = useCallback(
    (next: Composition) => setComposition(sanitizeComposition(symbol, next)),
    [symbol],
  );

  // The URL follows once the changes pause, so a composed icon can be linked to.
  const query = compositionToQuery(composition);
  useEffect(() => {
    const url = query ? `${pathname}?${query}` : pathname;
    if (url === window.location.pathname + window.location.search) return;
    const timer = window.setTimeout(() => window.history.replaceState(null, "", url), URL_SYNC_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [pathname, query]);

  // A composed icon has no source file to show, so its component is written from the drawing.
  const composed = isComposed(composition);
  const usage = useMemo(() => compositionUsage(symbol, composition), [symbol, composition]);
  const [drawnCode, setDrawnCode] = useState<{ query: string; code: string } | null>(null);
  useEffect(() => {
    const node = previewRef.current;
    if (!node || !composed) return;

    const read = () => {
      const svg = node.querySelector("svg");
      // Until the artwork for a new badge arrives there is only a placeholder to read.
      if (!svg?.querySelector("mask")) return;
      // Named after the page's symbol, like the file it is shown in, whatever was composed onto it.
      const code = composedComponentCode(symbol.component, svg, [
        "The same icon with symbols-react:",
        ...usage.importLines.map((line) => `  ${line}`),
        `  ${usage.element}`,
      ]);
      setDrawnCode((current) => (current?.query === query && current.code === code ? current : { query, code }));
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(node, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [composed, query, symbol, usage]);

  const code = !composed
    ? componentCode
    : drawnCode?.query === query
      ? drawnCode.code
      : // Before the drawing can be read: the previous component, or how to compose it with the package.
        (drawnCode?.code ?? compositionSnippet(symbol, composition));
  // Highlighting the code is the slow part, so the icon updates first.
  const shownCode = useDeferredValue(code);

  const icon = useMemo(
    () => (
      <div ref={previewRef} className="contents">
        <SymbolIcon
          name={symbol.name}
          composition={composition}
          width={250}
          height={250}
          fill="#FFFFFF"
          className="transition-all duration-300 group-hover:scale-110 active:scale-100 transition-all duration-75 ease-in-out p-8"
        />
      </div>
    ),
    [symbol.name, composition],
  );

  return (
    <IconDetailActions iconName={symbol.component} componentCode={shownCode}>
      <IconDisplay
        iconName={symbol.component}
        symbolName={symbol.name}
        bookmarkKey={bookmarkKey(symbol, composition)}
        icon={icon}
      >
        <ComposePanel symbol={symbol} composition={composition} onChange={handleChange} />
      </IconDisplay>
    </IconDetailActions>
  );
}
