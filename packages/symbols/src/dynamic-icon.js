"use client";

import * as React from "react";
import { failureOf, loadIcon, peekIcon, subscribe } from "./load.js";

const h = React.createElement;
const never = () => () => {};

// "ready", "failed" or "pending", for an icon and whatever is composed onto it.
function statusOf(name, badge, contains) {
  let status = "ready";
  for (const part of [name, badge, contains]) {
    if (!part || peekIcon(part)) continue;
    if (failureOf(part)) return "failed";
    status = "pending";
  }
  return status;
}

// Draws the icon once its parts have loaded. Until then it either waits, which lets a
// server finish the icon before sending it, or holds the icon's place.
const Draw = React.forwardRef(function Draw({ symbolName, mark, inner, wait, placeholder, ...props }, ref) {
  for (const part of [symbolName, mark, inner]) {
    const failure = part && failureOf(part);
    if (failure) throw failure;
  }
  const Base = peekIcon(symbolName);
  const Badge = mark && peekIcon(mark);
  const Inner = inner && peekIcon(inner);

  if (!Base || (mark && !Badge) || (inner && !Inner)) {
    const loading = Promise.all([loadIcon(symbolName), mark && loadIcon(mark), inner && loadIcon(inner)]);
    // A failure is recorded by loadIcon and thrown on the next render.
    loading.catch(() => {});
    if (wait) throw loading;
    return placeholder;
  }
  return h(Base, { ...props, ref, badge: Badge || props.badge, contains: Inner || undefined });
});

/**
 * An icon chosen by symbol name: `<Icon name="folder.badge.plus" />`. The artwork is
 * loaded when the icon first renders. `badge` and `contains` take symbol names too.
 */
export const Icon = React.forwardRef(function Icon({ name, badge, contains, fallback, ...props }, ref) {
  const mark = typeof badge === "string" ? badge : undefined;
  const inner = typeof contains === "string" ? contains : undefined;

  // True on a server and while the browser takes over the server's markup.
  const fromServer = React.useSyncExternalStore(never, () => false, () => true);
  // An icon the server drew keeps waiting for its artwork, so that markup stays in place.
  // An icon that first appears in the browser holds its place and draws as soon as the
  // artwork arrives: a Suspense boundary would hold the reveal back for a moment.
  const [waits] = React.useState(fromServer);
  // Draw again when the artwork arrives.
  const snapshot = () => statusOf(name, mark, inner);
  React.useSyncExternalStore(subscribe, snapshot, snapshot);

  let placeholder = fallback;
  if (placeholder === undefined) {
    // Holds the icon's place in the line until the artwork arrives.
    const sized = props.width !== undefined || props.height !== undefined || props.size !== undefined;
    placeholder = h("svg", {
      width: sized ? (props.width ?? props.size) : "1em",
      height: sized ? (props.height ?? props.size) : "1em",
      className: props.className,
      style: props.style,
      "aria-hidden": true,
    });
  }

  const drawn = h(Draw, {
    ...props,
    badge: badge === true ? true : undefined,
    symbolName: name,
    mark,
    inner,
    wait: waits,
    placeholder,
    ref,
  });
  return waits ? h(React.Suspense, { fallback: placeholder }, drawn) : drawn;
});
