import * as React from "react";

const h = React.createElement;

// Symbols are drawn at 20 units per em, the scale SF Symbols uses. A circle
// symbol is one em tall, and every icon keeps its size relative to the others.
const UNITS_PER_EM = 20;

// Applied only when a stroke is set, to match what 1.x rendered.
const STROKE_DEFAULTS = { strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };

// Measured from SF Symbols' own badge, slash and enclosed variants.
const LINE = 1.5; // weight of a regular stroke
const GAP = 1.33; // clear space cut around a badge or slash
const BADGE_RADIUS = 4.96;
const DOT_RADIUS = 3.39;

const WHITE = "#fff";
const BLACK = "#000";

const round = (value) => Math.round(value * 100) / 100;
const em = (units) => Math.round((units / UNITS_PER_EM) * 1000) / 1000 + "em";

function toPath(path, index) {
  return h("path", typeof path === "string" ? { key: index, d: path } : { key: index, ...path });
}

function pathsOf(symbol) {
  return symbol.paths || (symbol.paths = typeof symbol.body === "string" ? toPath(symbol.body) : symbol.body.map(toPath));
}

// Props for the root <svg>, shared by plain and composed icons.
function rootProps(props, ref, x, y, width, height) {
  const stroked = props.stroke != null && props.stroke !== "none";
  const svgProps = { viewBox: x + " " + y + " " + width + " " + height, ...(stroked ? STROKE_DEFAULTS : null), ...props, ref };

  if (svgProps.fill == null) svgProps.fill = "currentColor";

  // With neither dimension set, size from the font. With one set, leave the
  // other to the browser, which keeps the viewBox's proportions.
  if (props.width == null && props.height == null) {
    svgProps.width = em(width);
    svgProps.height = em(height);
  }

  const labelled = props["aria-label"] != null || props["aria-labelledby"] != null || props.role != null;
  if (!labelled && props["aria-hidden"] == null) svgProps["aria-hidden"] = true;

  return svgProps;
}

// A symbol drawn into the mask: white adds ink, black removes it. `weight` thickens
// it, in the symbol's own units, to make up for what scaling down takes away.
function ink(symbol, x, y, scale, colour, weight) {
  return h(
    "g",
    {
      transform: "translate(" + round(x) + " " + round(y) + ") scale(" + Math.round(scale * 1000) / 1000 + ")",
      fill: colour,
      ...(weight > 0 && { stroke: colour, strokeWidth: round(weight), strokeLinejoin: "round" }),
    },
    pathsOf(symbol),
  );
}

// Extra weight for a symbol drawn at `scale`, so thin strokes stay legible: SF Symbols'
// own small insets keep most of their full-size weight. Filled symbols are left alone,
// since thickening them would close up their details.
function weightAt(symbol, scale) {
  return symbol.name.includes(".fill") ? 0 : (LINE * (Math.pow(scale, 0.2) - scale)) / scale;
}

// React 18 and later give stable ids across server and client. Earlier versions get a counter.
let fallbackIds = 0;
const useSymbolId = React.useId || (() => React.useState(() => "symbol-" + ++fallbackIds)[0]);

// An icon with a badge, a slash or another symbol inside it. Everything is drawn into
// one mask and painted with one rectangle, so the result is a single shape in whatever
// colour the icon has.
function Composed({ symbol, forwardedRef, badge, badgePosition, slash, inner, ...props }) {
  const id = useSymbolId();
  const { width, height } = symbol;
  const layers = [h("g", null, pathsOf(symbol))];
  const box = [0, 0, width, height];
  const extend = (left, top, right, bottom) => {
    box[0] = Math.min(box[0], left);
    box[1] = Math.min(box[1], top);
    box[2] = Math.max(box[2], right);
    box[3] = Math.max(box[3], bottom);
  };

  if (inner) {
    const [centreX, centreY, halfWidth, halfHeight, rectangular, solid] = symbol.opening;
    const fit = rectangular
      ? Math.min((halfWidth * 2) / inner.width, (halfHeight * 2) / inner.height)
      : 1 / Math.hypot(inner.width / (halfWidth * 2), inner.height / (halfHeight * 2));
    const scale = Math.min(fit * 0.8, 0.62);
    layers.push(ink(inner, centreX - (inner.width * scale) / 2, centreY - (inner.height * scale) / 2, scale, solid ? BLACK : WHITE, weightAt(inner, scale)));
  }

  if (slash) {
    // A 45° line through the centre, about as long as the symbol is big.
    const side = Math.max(14, ((width + height) / 2) * 0.985);
    const reach = (side - LINE) / 2;
    const d = "M" + round(width / 2 - reach) + " " + round(height / 2 - reach) + "L" + round(width / 2 + reach) + " " + round(height / 2 + reach);
    const line = (colour, thickness) => h("path", { d, fill: "none", stroke: colour, strokeWidth: thickness, strokeLinecap: "round" });
    layers.push(line(BLACK, LINE + GAP * 2), line(WHITE, LINE));
    extend(width / 2 - side / 2, height / 2 - side / 2, width / 2 + side / 2, height / 2 + side / 2);
  }

  if (badge) {
    const glyph = badge === true ? null : badge.symbol;
    const radius = glyph ? BADGE_RADIUS : DOT_RADIUS;
    const position = badgePosition || "bottom-right";
    // The badge sits just inside a corner, as SF Symbols places its own.
    const x = position.endsWith("right") ? width - radius * 0.16 : radius * 0.16;
    const y = position.startsWith("bottom") ? height - radius * 0.65 : radius * 0.65;
    const circle = (colour, size) => h("circle", { cx: round(x), cy: round(y), r: round(size), fill: colour });
    layers.push(circle(BLACK, radius + GAP));

    if (!glyph) {
      layers.push(circle(WHITE, radius));
    } else {
      const largest = Math.max(glyph.width, glyph.height);
      // A symbol that is already a circle is the badge. Anything else is cut out of one.
      const drawn = /\.circle(\.fill)?$/.test(glyph.name);
      const scale = ((drawn ? 1 : 0.625) * radius * 2) / largest;
      const placed = ink(glyph, x - (glyph.width * scale) / 2, y - (glyph.height * scale) / 2, scale, drawn ? WHITE : BLACK, weightAt(glyph, scale));
      if (!drawn) layers.push(circle(WHITE, radius));
      layers.push(placed);
    }
    extend(x - radius, y - radius, x + radius, y + radius);
  }

  const [left, top] = box.map(round);
  const boxWidth = round(box[2] - box[0]);
  const boxHeight = round(box[3] - box[1]);

  return h(
    "svg",
    rootProps(props, forwardedRef, left, top, boxWidth, boxHeight),
    h("mask", { id, fill: WHITE, stroke: "none" }, ...layers),
    h("rect", { x: left, y: top, width: boxWidth, height: boxHeight, stroke: "none", mask: "url(#" + id + ")" }),
  );
}

/**
 * Creates an icon component.
 *
 * @param {string} name Dotted symbol name, such as "folder.badge.plus".
 * @param {number} width Width of the artwork in symbol units.
 * @param {number} height Height of the artwork in symbol units.
 * @param {string | Array<string | object>} body One path, or a list of paths. A path is
 *   its `d` string, or an object of `<path>` props when it needs more than `d`.
 * @param {false | number[]} [extra] `false` for a symbol that must be shown as drawn, so
 *   it takes no composition props. For a container, its opening:
 *   `[centreX, centreY, halfWidth, halfHeight, rectangular, solid]`.
 */
export function createIcon(name, width, height, body, extra) {
  const symbol = { name, width, height, body, opening: extra || undefined };

  const Icon = React.forwardRef(function (props, ref) {
    const { badge, badgePosition, slash, contains, ...rest } = props;
    if (extra !== false) {
      // Ignore what can't be drawn: a symbol that must be shown as drawn, or contents
      // for a symbol with no opening.
      const mark = badge === true || (badge && badge.symbol) ? badge : undefined;
      const inner = symbol.opening && contains ? contains.symbol : undefined;
      if (mark || slash || inner) {
        return h(Composed, { ...rest, symbol, forwardedRef: ref, badge: mark, badgePosition, slash, inner });
      }
    }
    return h("svg", rootProps(rest, ref, 0, 0, width, height), pathsOf(symbol));
  });

  Icon.displayName = "Icon" + name.replace(/(?:^|\.)(\w)/g, (_, first) => first.toUpperCase());
  // Read by other icons when this one is used as a badge or placed inside a container.
  Icon.symbol = extra === false ? undefined : symbol;
  return Icon;
}
