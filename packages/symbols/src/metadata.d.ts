import type { SymbolName } from "./names.js";

export type { SymbolName } from "./names.js";

export interface SymbolMetadata {
  /** Dotted symbol name, such as `folder.badge.plus`. Also its path under `symbols-react/icons/`. */
  name: SymbolName;
  /** Exported component name, such as `IconFolderBadgePlus`. */
  component: string;
  /** Subject categories, such as `"devices"` or `"weather"`. */
  categories: string[];
  /** Rendering features SF Symbols offers for the symbol. This package draws every symbol in one colour. */
  features?: ("multicolor" | "variable")[];
  /** SF Symbols release that introduced the name, such as `"2019"` or `"2024.1"`. */
  since?: string;
  /** Set on a deprecated name: the current name to use instead. */
  aliasOf?: SymbolName;
  /** Set when the artwork is identical to another symbol's: that symbol's name. */
  sameAs?: SymbolName;
  /** Usage restriction attached to the symbol. */
  notice?: string;
  /** True for icons that aren't part of SF Symbols, such as brand logos. */
  custom?: true;
  /** True when another symbol can be placed inside this one with `contains`. */
  container?: true;
  /**
   * Variants the symbol has for a language or for right-to-left text, such as
   * `["ar", "hi", "rtl"]`. It can be imported from `symbols-react/localized/<name>`.
   */
  locales?: string[];
  /** Set on a localized variant such as `text.bubble.rtl`: the symbol it is a variant of. */
  localizes?: SymbolName;
}

export declare const symbols: readonly SymbolMetadata[];
export declare const categories: readonly string[];
