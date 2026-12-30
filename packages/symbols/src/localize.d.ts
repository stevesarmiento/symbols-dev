import type { IconComponent, LocalizedIcon } from "./types.js";

/**
 * Creates an icon that swaps to a variant drawn for a language or for right-to-left text.
 *
 * @param Base The icon to show when no variant applies.
 * @param variants Icons keyed by language code, such as `ar`, plus `rtl` for right-to-left.
 */
export declare function localize<Base extends IconComponent, Locales extends string>(
  Base: Base,
  variants: Record<Locales, IconComponent>,
): LocalizedIcon<Base, Locales>;
