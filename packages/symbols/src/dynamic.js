import * as React from "react";

const h = React.createElement;

// Promises of icon components, by symbol name.
const components = new Map();
// One lazy component for each combination of symbol, badge and contents.
const combinations = new Map();
let table;

/**
 * Loads one icon by symbol name. The table of names is itself loaded on first use, so
 * importing this module costs almost nothing until an icon is asked for.
 */
export function loadIcon(name) {
  let pending = components.get(name);
  if (!pending) {
    table ||= import("./loaders.js");
    pending = table
      .then(({ loaders }) => {
        if (!Object.prototype.hasOwnProperty.call(loaders, name)) throw new Error(`symbols-react: there is no symbol named "${name}"`);
        return loaders[name]();
      })
      // An icon module has one export: the icon.
      .then((module) => Object.values(module)[0]);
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
