import type * as React from "react";

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  /** Defaults to the artwork's width in em, so the icon scales with the text around it. */
  width?: number | string;
  /** Defaults to the artwork's height in em, so the icon scales with the text around it. */
  height?: number | string;
  /** Defaults to `currentColor`. */
  fill?: string;
}

export type IconComponent = React.ForwardRefExoticComponent<IconProps & React.RefAttributes<SVGSVGElement>>;

/** One `<path>`: its `d` string, or its props when it needs more than `d`. */
export type IconPath = string | (React.SVGProps<SVGPathElement> & { d: string });
