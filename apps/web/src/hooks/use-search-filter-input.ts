import * as React from "react";

import {
  readSearchInput,
  resolveFilterFromInput,
  type SearchFilter,
  type SearchInputState,
} from "@/lib/search-filters";

interface SearchFilterInput {
  /** Text currently in the input (the filter badge is not part of it). */
  input: string;
  /** What that text means: ordinary search, an open slash draft, or a term within a filter. */
  state: SearchInputState;
  /** Use as the input's change handler; applies a filter when the text resolves to one. */
  setInput: (next: string) => void;
  /** Apply a filter picked from the list, replacing the slash draft. */
  applyFilter: (filter: SearchFilter) => void;
  clearFilter: () => void;
}

/**
 * Input state for a search box with slash filters. Holds the raw text and the applied filter
 * separately, so the filter shows as a badge while the text stays an ordinary search term.
 */
export function useSearchFilterInput(
  filters: readonly SearchFilter[],
  /** Text the box starts with (a search carried in the URL). Read once on mount. */
  initialInput = "",
): SearchFilterInput {
  const [initial] = React.useState(() => {
    const resolved = resolveFilterFromInput(initialInput, filters);
    return resolved
      ? { input: resolved.rest, filter: resolved.filter }
      : { input: initialInput, filter: null };
  });
  const [input, setRawInput] = React.useState(initial.input);
  const [activeFilter, setActiveFilter] = React.useState<SearchFilter | null>(initial.filter);

  const state = React.useMemo(
    () => readSearchInput(input, activeFilter, filters),
    [input, activeFilter, filters],
  );

  const setInput = React.useCallback(
    (next: string) => {
      // One filter at a time: with a badge applied, everything typed is the term. A space typed
      // straight after `/weather` out of habit is not part of it.
      if (activeFilter) {
        setRawInput(next.trimStart());
        return;
      }
      const resolved = resolveFilterFromInput(next, filters);
      if (!resolved) {
        setRawInput(next);
        return;
      }
      setActiveFilter(resolved.filter);
      setRawInput(resolved.rest);
    },
    [activeFilter, filters],
  );

  const applyFilter = React.useCallback((filter: SearchFilter) => {
    setActiveFilter(filter);
    setRawInput("");
  }, []);

  const clearFilter = React.useCallback(() => setActiveFilter(null), []);

  return { input, state, setInput, applyFilter, clearFilter };
}
