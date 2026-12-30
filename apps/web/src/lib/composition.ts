import type { SymbolMetadata, SymbolName } from "@/lib/symbols";
import { getSymbol, getSymbolByComponent } from "@/lib/symbols";

export const BADGE_POSITIONS = ["top-left", "top-right", "bottom-left", "bottom-right"] as const;
export type BadgePosition = (typeof BADGE_POSITIONS)[number];

export interface Composition {
  /** A symbol name, or `true` for a plain dot. */
  badge?: SymbolName | true;
  badgePosition?: BadgePosition;
  slash?: boolean;
  contains?: SymbolName;
  /**
   * A container the symbol is placed inside of. The drawing is then the container with the
   * symbol as its contents, and the badge and slash go on the container. See `resolveDrawing`.
   */
  inside?: SymbolName;
}

/** Symbols with a usage notice are shown as drawn: they take no composition and join none. */
export function isComposable(symbol: SymbolMetadata | undefined): symbol is SymbolMetadata {
  return !!symbol && !symbol.notice;
}

export function isComposed(composition: Composition) {
  return !!(composition.badge || composition.slash || composition.contains || composition.inside);
}

/**
 * What is actually drawn. A symbol placed inside a container is the container holding that
 * symbol: `heart` with `inside: "circle"` draws `circle` with `contains: "heart"`. The page, the
 * URL and the bookmark stay the symbol's own, so the container can be changed or taken away.
 */
export function resolveDrawing(symbol: SymbolMetadata, composition: Composition) {
  const container = composition.inside ? getSymbol(composition.inside) : undefined;
  if (!container) return { base: symbol, composition };
  const { inside: _inside, ...rest } = composition;
  return { base: container, composition: { ...rest, contains: symbol.name } satisfies Composition };
}

/** Drops whatever the symbol cannot take, so what is left always renders and type-checks. */
export function sanitizeComposition(symbol: SymbolMetadata, composition: Composition): Composition {
  if (!isComposable(symbol)) return {};
  const clean: Composition = {};
  if (composition.badge === true) clean.badge = true;
  else if (composition.badge && isComposable(getSymbol(composition.badge))) clean.badge = composition.badge;
  if (clean.badge && composition.badgePosition && composition.badgePosition !== "bottom-right") {
    if (BADGE_POSITIONS.includes(composition.badgePosition)) clean.badgePosition = composition.badgePosition;
  }
  if (composition.slash) clean.slash = true;
  if (symbol.container && composition.contains && isComposable(getSymbol(composition.contains))) {
    clean.contains = composition.contains;
  }
  // A container holds one plain symbol, so a container is not itself placed inside another.
  if (!symbol.container && composition.inside) {
    const container = getSymbol(composition.inside);
    if (container?.container && isComposable(container)) clean.inside = composition.inside;
  }
  return clean;
}

interface Params {
  get(name: string): string | null;
}

export function compositionFromParams(symbol: SymbolMetadata, params: Params): Composition {
  const badge = params.get("badge");
  return sanitizeComposition(symbol, {
    badge: badge === "dot" ? true : ((badge ?? undefined) as SymbolName | undefined),
    badgePosition: (params.get("at") ?? undefined) as BadgePosition | undefined,
    slash: params.get("slash") === "1",
    contains: (params.get("contains") ?? undefined) as SymbolName | undefined,
    inside: (params.get("inside") ?? undefined) as SymbolName | undefined,
  });
}

export function compositionToQuery(composition: Composition) {
  const params = new URLSearchParams();
  if (composition.inside) params.set("inside", composition.inside);
  if (composition.badge) params.set("badge", composition.badge === true ? "dot" : composition.badge);
  if (composition.badge && composition.badgePosition) params.set("at", composition.badgePosition);
  if (composition.slash) params.set("slash", "1");
  if (composition.contains) params.set("contains", composition.contains);
  return params.toString();
}

/**
 * A bookmark is an export name, optionally followed by a composition: `IconFolder` or
 * `IconFolder?badge=plus&slash=1`. It is also the path of the icon's page under `/icon/`.
 */
export function bookmarkKey(symbol: SymbolMetadata, composition: Composition = {}) {
  const query = compositionToQuery(sanitizeComposition(symbol, composition));
  return query ? `${symbol.component}?${query}` : symbol.component;
}

export function parseBookmark(key: string) {
  const [component, query = ""] = key.split("?");
  const symbol = getSymbolByComponent(component);
  if (!symbol) return undefined;
  return { symbol, composition: compositionFromParams(symbol, new URLSearchParams(query)) };
}

/** How to write the composition with the package: the import, and the element. */
export function compositionUsage(page: SymbolMetadata, pageComposition: Composition) {
  const { base: symbol, composition } = resolveDrawing(page, pageComposition);
  const badge = typeof composition.badge === "string" ? getSymbol(composition.badge) : undefined;
  const contents = composition.contains ? getSymbol(composition.contains) : undefined;

  // A drawing for one language is used through the localized icon, which picks it from a
  // prop. As a badge or as contents it has to be the drawing itself, imported by its path.
  const localized = symbol.localizes ? getSymbol(symbol.localizes) : undefined;
  const drawn = localized ?? symbol;
  const fromRoot = new Set<string>();
  const importLines: string[] = [];
  if (localized) importLines.push(`import { ${localized.component} } from "symbols-react/localized/${localized.name}";`);
  else fromRoot.add(symbol.component);
  for (const part of [badge, contents]) {
    if (!part) continue;
    if (part.localizes) importLines.push(`import { ${part.component} } from "symbols-react/icons/${part.name}";`);
    else fromRoot.add(part.component);
  }
  if (fromRoot.size > 0) importLines.unshift(`import { ${Array.from(fromRoot).join(", ")} } from "symbols-react";`);

  const props: string[] = [];
  if (localized) {
    const code = symbol.name.slice(localized.name.length + 1);
    props.push(code === "rtl" ? 'dir="rtl"' : `locale="${code}"`);
  }
  const named: string[] = [`name="${symbol.name}"`];
  if (contents) {
    props.push(`contains={${contents.component}}`);
    named.push(`contains="${contents.name}"`);
  }
  if (badge) {
    props.push(`badge={${badge.component}}`);
    named.push(`badge="${badge.name}"`);
  } else if (composition.badge === true) {
    props.push("badge");
    named.push("badge");
  }
  if (composition.badge && composition.badgePosition) {
    props.push(`badgePosition="${composition.badgePosition}"`);
    named.push(`badgePosition="${composition.badgePosition}"`);
  }
  if (composition.slash) {
    props.push("slash");
    named.push("slash");
  }

  return {
    importLines: Array.from(new Set(importLines)),
    element: `<${drawn.component} ${props.join(" ")} />`,
    namedElement: `<Icon ${named.join(" ")} />`,
  };
}

/** A short example that draws the composition with the package. */
export function compositionSnippet(symbol: SymbolMetadata, composition: Composition) {
  const { importLines, element, namedElement } = compositionUsage(symbol, composition);
  return `${importLines.join("\n")}

export function Example() {
  return ${element};
}

// Or by name, loaded on demand:
// import { Icon } from "symbols-react/dynamic";
// ${namedElement}
`;
}
