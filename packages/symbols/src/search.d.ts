import type { SymbolMetadata } from "./metadata.js";

export interface SearchOptions {
  /** Most results to return. Defaults to 50. */
  limit?: number;
  /** Only symbols in this category, such as `"weather"`. */
  category?: string;
  /**
   * Include deprecated names as results of their own. By default a deprecated name
   * finds the symbol it was renamed to.
   */
  deprecated?: boolean;
}

/**
 * Finds symbols by name or by meaning, best match first. "settings" finds `gearshape`,
 * "delete" finds `trash`, "folder plus" finds `folder.badge.plus`. A component name
 * such as `IconFolderBadgePlus` finds its symbol.
 */
export declare function search(query: string, options?: SearchOptions): SymbolMetadata[];
