import { createElement, forwardRef } from "react";

// Symbols are drawn at 20 units per em, the scale SF Symbols uses. A circle
// symbol is one em tall, and every icon keeps its size relative to the others.
const UNITS_PER_EM = 20;

// Applied only when a stroke is set, to match what 1.x rendered.
const STROKE_DEFAULTS = { strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };

function em(units) {
  return Math.round((units / UNITS_PER_EM) * 1000) / 1000 + "em";
}

function toPath(path, index) {
  return createElement("path", typeof path === "string" ? { key: index, d: path } : { key: index, ...path });
}

/**
 * Creates an icon component.
 *
 * @param {string} name Dotted symbol name, such as "folder.badge.plus".
 * @param {number} width Width of the artwork in symbol units.
 * @param {number} height Height of the artwork in symbol units.
 * @param {string | Array<string | object>} body One path, or a list of paths. A path is
 *   its `d` string, or an object of `<path>` props when it needs more than `d`.
 */
export function createIcon(name, width, height, body) {
  const viewBox = "0 0 " + width + " " + height;
  let children;

  const Icon = forwardRef(function (props, ref) {
    if (children === undefined) {
      children = typeof body === "string" ? toPath(body) : body.map(toPath);
    }

    const stroked = props.stroke != null && props.stroke !== "none";
    const svgProps = { viewBox, ...(stroked ? STROKE_DEFAULTS : null), ...props, ref };

    if (svgProps.fill == null) svgProps.fill = "currentColor";

    // With neither dimension set, size from the font. With one set, leave the
    // other to the browser, which keeps the viewBox's proportions.
    if (props.width == null && props.height == null) {
      svgProps.width = em(width);
      svgProps.height = em(height);
    }

    const labelled = props["aria-label"] != null || props["aria-labelledby"] != null || props.role != null;
    if (!labelled && props["aria-hidden"] == null) svgProps["aria-hidden"] = true;

    return createElement("svg", svgProps, children);
  });

  Icon.displayName = "Icon" + name.replace(/(?:^|\.)(\w)/g, (_, first) => first.toUpperCase());
  return Icon;
}
