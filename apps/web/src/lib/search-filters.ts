/**
 * Slash filters for the search palette: typing `/name` at the very start of the input turns into
 * a filter badge and scopes the results to that filter's symbols (`/weather` → the weather
 * category).
 *
 * This module is the grammar only: pure functions over a list of filters, no React and no symbol
 * data. Filters themselves are declared in `search-filter-registry.ts`; the palette reads its
 * input through `readSearchInput` and never needs to know what a particular filter is.
 *
 * It cannot collide with ordinary search: a filter is only ever read from a leading slash, and no
 * symbol name starts with one. Input without a leading slash comes back untouched as
 * `mode: 'search'`.
 */

import type { SymbolName } from "@/lib/symbols";

export const FILTER_TRIGGER = "/";

export interface SearchFilter {
  /** Stable id for React keys, e.g. `category:weather`. */
  id: string;
  /** What is typed after the slash. Lowercase, no whitespace. */
  name: string;
  /** Other spellings that resolve to this filter. Lowercase, no whitespace. */
  aliases?: readonly string[];
  /** Shown on the badge and in the filter picker. */
  label: string;
  /** Short description for the picker row, e.g. "164 symbols". */
  description: string;
  /** The category the results are scoped to. */
  category: string;
  /** A symbol that stands for the filter in the picker. */
  symbol?: SymbolName;
}

export type SearchInputState =
  /** Ordinary search; `term` is exactly what was typed. */
  | { mode: "search"; term: string }
  /** A leading slash that has not resolved to a filter yet: show the matching filters. */
  | { mode: "picking"; draft: string; matches: SearchFilter[] }
  /** A filter is applied; `term` narrows within it. */
  | { mode: "filtered"; filter: SearchFilter; term: string };

function spellings(filter: SearchFilter): readonly string[] {
  return filter.aliases ? [filter.name, ...filter.aliases] : [filter.name];
}

function normalizeDraft(draft: string): string {
  return draft.trim().toLowerCase();
}

/**
 * Filters whose name or an alias starts with the draft, in registry order with name matches ahead
 * of alias-only matches. An empty draft (just `/`) lists every filter.
 */
export function matchFilters(draft: string, filters: readonly SearchFilter[]): SearchFilter[] {
  const needle = normalizeDraft(draft);
  if (!needle) return [...filters];

  const byName: SearchFilter[] = [];
  const byAlias: SearchFilter[] = [];
  for (const filter of filters) {
    if (filter.name.startsWith(needle)) byName.push(filter);
    else if (filter.aliases?.some((alias) => alias.startsWith(needle))) byAlias.push(filter);
  }
  return [...byName, ...byAlias];
}

/** The filter spelled exactly by the draft, or null. First in registry order wins. */
export function findFilter(draft: string, filters: readonly SearchFilter[]): SearchFilter | null {
  const needle = normalizeDraft(draft);
  if (!needle) return null;
  return filters.find((filter) => spellings(filter).includes(needle)) ?? null;
}

/**
 * Whether more typing could still turn the draft into a different filter (`/home` is exact but
 * `/homework` could be another filter). Such a draft must not apply itself mid-word.
 */
function couldBecomeAnotherFilter(
  draft: string,
  resolved: SearchFilter,
  filters: readonly SearchFilter[],
): boolean {
  const needle = normalizeDraft(draft);
  return filters.some(
    (filter) =>
      filter !== resolved &&
      spellings(filter).some((spelling) => spelling !== needle && spelling.startsWith(needle)),
  );
}

/**
 * Decides whether raw input applies a filter, and what text is left over to search within it:
 *
 * - `/weather` applies as soon as it is complete, unless it is also the start of another filter.
 * - `/weather rain` (typed with a space, or pasted) applies the filter and keeps `rain` as the term.
 *
 * Returns null while the input is ordinary search or still an unfinished draft.
 */
export function resolveFilterFromInput(
  input: string,
  filters: readonly SearchFilter[],
): { filter: SearchFilter; rest: string } | null {
  if (!input.startsWith(FILTER_TRIGGER)) return null;

  const body = input.slice(FILTER_TRIGGER.length);
  const boundary = body.search(/\s/);

  if (boundary === -1) {
    const filter = findFilter(body, filters);
    if (!filter || couldBecomeAnotherFilter(body, filter, filters)) return null;
    return { filter, rest: "" };
  }

  const filter = findFilter(body.slice(0, boundary), filters);
  return filter ? { filter, rest: body.slice(boundary).trimStart() } : null;
}

/** Reads the palette's input, given the filter already applied as a badge (if any). */
export function readSearchInput(
  input: string,
  activeFilter: SearchFilter | null,
  filters: readonly SearchFilter[],
): SearchInputState {
  if (activeFilter) return { mode: "filtered", filter: activeFilter, term: input };
  if (!input.startsWith(FILTER_TRIGGER)) return { mode: "search", term: input };

  // Only the first word is the filter draft; anything after a space did not resolve to a filter.
  const draft = input.slice(FILTER_TRIGGER.length);
  const boundary = draft.search(/\s/);
  return boundary === -1
    ? { mode: "picking", draft, matches: matchFilters(draft, filters) }
    : { mode: "picking", draft, matches: [] };
}
