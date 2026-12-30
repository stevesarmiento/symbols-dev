import * as React from "react";
import { loaders, starts } from "./loaders.js";

const h = React.createElement;

// Promises of icon components, by symbol name.
const components = new Map();
// One lazy component for each combination of symbol, badge and contents.
const combinations = new Map();

// Icons load in groups of neighbouring names. `starts` holds the first name of each
// group in sorted order, so the group for a name is found by binary search.
function groupOf(name) {
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (starts[middle] <= name) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** Loads one icon by symbol name, along with the few dozen icons whose names sit beside it. */
export function loadIcon(name) {
  let pending = components.get(name);
  if (!pending) {
    pending = loaders[groupOf(String(name))]().then(({ icons }) => {
      const Icon = icons[name];
      if (!Icon) throw new Error(`symbols-react: there is no symbol named "${name}"`);
      return Icon;
    });
    components.set(name, pending);
    // Let a later render try again after a failed download.
    pending.catch(() => components.delete(name));
  }
  return pending;
}

function combine(key, name, badge, contains) {
  const Lazy = React.lazy(() =>
    Promise.all([loadIcon(name), badge && loadIcon(badge), contains && loadIcon(contains)]).then(
      ([Base, Badge, Inner]) => {
        if (!Badge && !Inner) return { default: Base };
        return {
          default: React.forwardRef(function (props, ref) {
            return h(Base, { ...props, ref, badge: Badge || props.badge, contains: Inner || undefined });
          }),
        };
      },
      (error) => {
        combinations.delete(key);
        throw error;
      },
    ),
  );
  combinations.set(key, Lazy);
  return Lazy;
}

/**
 * An icon chosen by symbol name: `<Icon name="folder.badge.plus" />`. The artwork is
 * loaded when the icon first renders. `badge` and `contains` take symbol names too.
 */
export const Icon = React.forwardRef(function Icon({ name, badge, contains, fallback, ...props }, ref) {
  const mark = typeof badge === "string" ? badge : "";
  const inner = typeof contains === "string" ? contains : "";
  // Symbol names never contain a slash.
  const key = name + "/" + mark + "/" + inner;
  const Lazy = combinations.get(key) || combine(key, name, mark, inner);

  let placeholder = fallback;
  if (placeholder === undefined) {
    // Holds the icon's place in the line until the artwork arrives.
    const sized = props.width !== undefined || props.height !== undefined;
    placeholder = h("svg", {
      width: sized ? props.width : "1em",
      height: sized ? props.height : "1em",
      className: props.className,
      style: props.style,
      "aria-hidden": true,
    });
  }

  return h(React.Suspense, { fallback: placeholder }, h(Lazy, { ...props, badge: badge === true ? true : undefined, ref }));
});
