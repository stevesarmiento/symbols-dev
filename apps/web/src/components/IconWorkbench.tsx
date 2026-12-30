"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { ComposePanel } from "@/components/ComposePanel";
import { IconDetailActions } from "@/components/IconDetailActions";
import { IconDisplay } from "@/components/IconDisplay";
import { SymbolIcon } from "@/components/SymbolIcon";
import {
  bookmarkKey,
  compositionFromParams,
  compositionSnippet,
  compositionToQuery,
  isComposed,
  sanitizeComposition,
  type Composition,
} from "@/lib/composition";
import type { SymbolMetadata } from "@/lib/symbols";

interface IconWorkbenchProps {
  symbol: SymbolMetadata;
  /** The icon as a standalone component, shown until something is composed onto it. */
  componentCode: string;
}

export function IconWorkbench({ symbol, componentCode }: IconWorkbenchProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // The composition lives in the URL, so a composed icon can be linked to and bookmarked.
  const composition = useMemo(() => compositionFromParams(symbol, searchParams), [symbol, searchParams]);

  const handleChange = useCallback(
    (next: Composition) => {
      const query = compositionToQuery(sanitizeComposition(symbol, next));
      // Next keeps useSearchParams in step with the History API, with no trip to the server.
      window.history.replaceState(null, "", query ? `${pathname}?${query}` : pathname);
    },
    [pathname, symbol],
  );

  const code = isComposed(composition) ? compositionSnippet(symbol, composition) : componentCode;

  return (
    <IconDetailActions iconName={symbol.component} componentCode={code}>
      <IconDisplay
        iconName={symbol.component}
        symbolName={symbol.name}
        bookmarkKey={bookmarkKey(symbol, composition)}
        icon={
          <SymbolIcon
            name={symbol.name}
            composition={composition}
            width={250}
            height={250}
            fill="#FFFFFF"
            className="transition-all duration-300 group-hover:scale-110 active:scale-100 transition-all duration-75 ease-in-out p-8"
          />
        }
      >
        <ComposePanel symbol={symbol} composition={composition} onChange={handleChange} />
      </IconDisplay>
    </IconDetailActions>
  );
}
