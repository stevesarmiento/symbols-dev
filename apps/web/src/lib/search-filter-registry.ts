import { BROWSABLE, CATEGORIES, getSymbol, type SymbolMetadata } from "@/lib/symbols";
import type { SearchFilter } from "@/lib/search-filters";

/** A symbol to stand for each category in the filter picker. Missing ones fall back to the category's first symbol. */
const CATEGORY_SYMBOLS: Record<string, string> = {
  accessibility: "accessibility",
  arrows: "arrow.right",
  automotive: "car",
  cameraandphotos: "camera",
  commerce: "cart",
  communication: "message",
  connectivity: "wifi",
  devices: "desktopcomputer",
  editing: "pencil",
  fitness: "figure.run",
  gaming: "gamecontroller",
  health: "heart",
  home: "house",
  human: "person",
  indices: "a.circle",
  keyboard: "keyboard",
  maps: "map",
  math: "plus.forwardslash.minus",
  media: "play",
  nature: "leaf",
  objectsandtools: "hammer",
  privacyandsecurity: "lock",
  shapes: "circle",
  textformatting: "textformat",
  time: "clock",
  transportation: "airplane",
  weather: "cloud.sun",
};

const symbolsByCategory = new Map<string, SymbolMetadata[]>();
for (const symbol of BROWSABLE) {
  for (const category of symbol.categories) {
    const list = symbolsByCategory.get(category);
    if (list) list.push(symbol);
    else symbolsByCategory.set(category, [symbol]);
  }
}

/** Every browsable symbol in a category, in name order. */
export function symbolsInCategory(category: string): readonly SymbolMetadata[] {
  return symbolsByCategory.get(category) ?? [];
}

/** "Camera & Photos" → `camera-photos`. */
function slashName(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * One slash filter per category: `/weather`, `/camera-photos`. The category id and each word of a
 * longer label also work (`/cameraandphotos`, `/camera`, `/photos`).
 */
export const SEARCH_FILTERS: readonly SearchFilter[] = CATEGORIES.map(({ id, label }) => {
  const name = slashName(label);
  const words = name.split("-");
  const aliases = [...new Set([id, ...(words.length > 1 ? words : [])])].filter(
    (alias) => alias !== name,
  );
  const inCategory = symbolsInCategory(id);

  return {
    id: `category:${id}`,
    name,
    aliases: aliases.length > 0 ? aliases : undefined,
    label,
    description: `${inCategory.length.toLocaleString("en-US")} symbols`,
    category: id,
    symbol: getSymbol(CATEGORY_SYMBOLS[id])?.name ?? inCategory[0]?.name,
  };
});
