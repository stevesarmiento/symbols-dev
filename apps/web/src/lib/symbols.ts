import { categories, symbols, type SymbolMetadata, type SymbolName } from "symbols-react/metadata";

export type { SymbolMetadata, SymbolName };

const CATEGORY_LABELS: Record<string, string> = {
  accessibility: "Accessibility",
  arrows: "Arrows",
  automotive: "Automotive",
  brands: "Brands",
  cameraandphotos: "Camera & Photos",
  commerce: "Commerce",
  communication: "Communication",
  connectivity: "Connectivity",
  devices: "Devices",
  editing: "Editing",
  fitness: "Fitness",
  gaming: "Gaming",
  health: "Health",
  home: "Home",
  human: "Human",
  indices: "Indices",
  keyboard: "Keyboard",
  maps: "Maps",
  math: "Math",
  media: "Media",
  nature: "Nature",
  objectsandtools: "Objects & Tools",
  privacyandsecurity: "Privacy & Security",
  shapes: "Shapes",
  textformatting: "Text Formatting",
  time: "Time",
  transportation: "Transportation",
  weather: "Weather",
};

export const CATEGORIES = categories.map((id) => ({
  id,
  label: CATEGORY_LABELS[id] ?? id.charAt(0).toUpperCase() + id.slice(1),
}));

export function isCategory(value: string | null | undefined): value is string {
  return !!value && categories.includes(value);
}

/** Symbols to browse: every current name. A renamed symbol appears once, under its current name. */
export const BROWSABLE: readonly SymbolMetadata[] = symbols.filter((symbol) => !symbol.aliasOf);

/** "8,800+", from the number of symbols there are to browse. */
export const SYMBOL_COUNT_LABEL = `${(Math.floor(BROWSABLE.length / 100) * 100).toLocaleString("en-US")}+`;

const byName = new Map<string, SymbolMetadata>(symbols.map((symbol) => [symbol.name, symbol]));
const byComponent = new Map<string, SymbolMetadata>(symbols.map((symbol) => [symbol.component, symbol]));
const byLowerComponent = new Map<string, SymbolMetadata>(
  symbols.map((symbol) => [symbol.component.toLowerCase(), symbol]),
);

export function getSymbol(name: string | null | undefined) {
  return name ? byName.get(name) : undefined;
}

export function getSymbolByComponent(component: string | null | undefined) {
  return component ? byComponent.get(component) : undefined;
}

/**
 * Finds the symbol a URL segment refers to. Accepts an export name (`IconFolderBadgePlus`),
 * a symbol name (`folder.badge.plus`), a slug (`folder-badge-plus`), or any of them in
 * another case or without the `Icon` prefix.
 */
export function resolveSymbol(value: unknown) {
  if (typeof value !== "string") return undefined;
  const trimmed = decodeURIComponent(value).trim();
  if (!trimmed) return undefined;

  const dotted = trimmed.toLowerCase().replace(/[-_ ]+/g, ".");
  const compact = trimmed.toLowerCase().replace(/[^a-z0-9]/g, "");

  return (
    byComponent.get(trimmed) ??
    byName.get(trimmed) ??
    byName.get(dotted) ??
    byLowerComponent.get(compact) ??
    byLowerComponent.get(`icon${compact}`) ??
    byName.get(dotted.replace(/^icon\.?/, ""))
  );
}

/** The export name without its `Icon` prefix, as the site has always shown it. */
export function displayName(symbol: SymbolMetadata) {
  return symbol.component.replace(/^Icon/, "");
}
