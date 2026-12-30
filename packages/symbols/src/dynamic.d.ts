import type * as React from "react";
import type { ComposableSymbolName, ContainerSymbolName, SymbolName } from "./names.js";
import type { BadgePosition, IconComponent, IconProps } from "./types.js";

export type { ComposableSymbolName, ContainerSymbolName, RestrictedSymbolName, SymbolName } from "./names.js";

interface SharedProps extends Omit<IconProps, "name" | "ref">, React.RefAttributes<SVGSVGElement> {
  /**
   * Shown while the artwork loads. Defaults to an empty `<svg>` that takes the same
   * `width`, `height`, `className` and `style`, so the layout does not move.
   */
  fallback?: React.ReactNode;
}

interface NamedComposition {
  /**
   * Adds a badge in a corner. Name a symbol to cut it out of a filled circle, or a
   * `.circle` symbol to use it as drawn. `true` gives a plain dot.
   */
  badge?: ComposableSymbolName | boolean;
  /** Corner the badge sits in. Defaults to `"bottom-right"`. */
  badgePosition?: BadgePosition;
  /** Draws a slash through the icon. */
  slash?: boolean;
}

export type DynamicIconProps = SharedProps &
  (
    | {
        /** Dotted symbol name, such as `"folder.badge.plus"`. */
        name: SymbolName;
        badge?: undefined;
        badgePosition?: undefined;
        slash?: undefined;
        contains?: undefined;
      }
    | ({ name: ComposableSymbolName; contains?: undefined } & NamedComposition)
    | ({
        name: ContainerSymbolName;
        /** A symbol to place inside this one. It is cut out of a filled container. */
        contains?: ComposableSymbolName;
      } & NamedComposition)
  );

/**
 * An icon chosen by symbol name. The artwork loads when the icon first renders, in a
 * group with the few dozen symbols whose names sit beside it. Use this when the name is
 * data. For an icon known ahead of time, import it instead.
 *
 * `badge` and `contains` take symbol names, with the same rules as the imported icons:
 * only containers take `contains`, and restricted symbols take no composition.
 */
export declare const Icon: React.ForwardRefExoticComponent<DynamicIconProps>;

/** Loads one icon's component by symbol name. Rejects when no symbol has that name. */
export declare function loadIcon(name: SymbolName): Promise<IconComponent>;
