import type * as React from "react";

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  /**
   * Draws the icon in a square box of this size, fitted and centred, so icons of
   * different shapes line up in a row. A number is in pixels. `width` and `height`
   * win over it. Without any of the three, the icon sizes itself from the font.
   */
  size?: number | string;
  /** Defaults to the artwork's width in em, so the icon scales with the text around it. */
  width?: number | string;
  /** Defaults to the artwork's height in em, so the icon scales with the text around it. */
  height?: number | string;
  /** Defaults to `currentColor`. */
  fill?: string;
}

export type BadgePosition = "top-left" | "top-right" | "bottom-left" | "bottom-right";

export interface CompositionProps {
  /**
   * Adds a badge in a corner. Pass a symbol to cut it out of a filled circle, or a
   * `.circle` symbol to use it as drawn. `true` gives a plain dot.
   */
  badge?: ComposableIcon | boolean;
  /** Corner the badge sits in. Defaults to `"bottom-right"`. */
  badgePosition?: BadgePosition;
  /** Draws a slash through the icon. */
  slash?: boolean;
}

export interface ContainerProps {
  /** A symbol to place inside this one. It is cut out of a filled container. */
  contains?: ComposableIcon;
}

type Component<Props> = React.ForwardRefExoticComponent<Props & React.RefAttributes<SVGSVGElement>>;

// Marks the icons that can be combined. It exists only in the types.
declare const composable: unique symbol;

/** Any icon. Shown as drawn, it takes the props of an `<svg>`. */
export type IconComponent = Component<IconProps>;

/** An icon that can take a badge or a slash, and can be used as a badge or placed inside a container. */
export type ComposableIcon = Component<IconProps & CompositionProps> & { readonly [composable]: true };

/** An icon with an opening that another symbol can be placed inside. */
export type ContainerIcon = Component<IconProps & CompositionProps & ContainerProps> & { readonly [composable]: true };

export interface LocaleProps {
  /**
   * The language the icon appears in, as a locale such as `"ar"` or `"hi-IN"`. The icon
   * uses its drawing for that language if it has one. A right-to-left language also
   * selects the right-to-left drawing.
   */
  locale?: string;
}

export interface DirectionProps {
  /** Text direction. `"rtl"` selects the drawing made for right-to-left text. */
  dir?: "ltr" | "rtl";
}

/**
 * An icon from `symbols-react/localized/…`. `Locales` lists the variants it has: language
 * codes, plus `"rtl"` when it has a right-to-left drawing. Only then does it take `dir`.
 */
export type LocalizedIcon<Base extends IconComponent, Locales extends string> = React.ForwardRefExoticComponent<
  Omit<React.ComponentProps<Base>, "dir"> & LocaleProps & ("rtl" extends Locales ? DirectionProps : unknown)
> & { readonly locales: readonly Locales[] };

/** One `<path>`: its `d` string, or its props when it needs more than `d`. */
export type IconPath = string | (React.SVGProps<SVGPathElement> & { d: string });

/**
 * A container's opening, in symbol units: `[centreX, centreY, halfWidth, halfHeight, shape]`.
 * `shape` is 0 for an ellipse and 1 for a rectangle. Add a sixth `1` for a filled
 * container, which has its contents cut out of it.
 */
export type IconOpening = readonly [number, number, number, number, 0 | 1] | readonly [number, number, number, number, 0 | 1, 1];

// Without this, a declaration file exports everything at its top level.
export {};
