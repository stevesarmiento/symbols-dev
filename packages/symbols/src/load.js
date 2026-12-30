import { loaders, starts } from "./loaders.js";

// Icon components that have arrived, and the names that could not be loaded.
const ready = new Map();
const failed = new Map();
const pending = new Map();
const listeners = new Set();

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

function announce() {
  for (const listener of listeners) listener();
}

/** Loads one icon by symbol name, along with the few dozen icons whose names sit beside it. */
export function loadIcon(name) {
  if (ready.has(name)) return Promise.resolve(ready.get(name));
  let request = pending.get(name);
  if (!request) {
    request = loaders[groupOf(String(name))]().then(
      ({ icons }) => {
        // Keep the whole group: its other icons are now free to draw.
        let arrived = false;
        for (const key in icons) {
          if (!ready.has(key)) {
            ready.set(key, icons[key]);
            arrived = true;
          }
        }
        pending.delete(name);
        if (!ready.has(name)) throw new Error(`symbols-react: there is no symbol named "${name}"`);
        failed.delete(name);
        if (arrived) announce();
        return ready.get(name);
      },
      (error) => {
        pending.delete(name);
        throw error;
      },
    );
    pending.set(name, request);
    request.catch((error) => {
      failed.set(name, error);
      announce();
    });
  }
  return request;
}

/** The icon if it has already loaded. Never starts a download. */
export function peekIcon(name) {
  return ready.get(name);
}

/** Why a name could not be loaded, if it could not. */
export function failureOf(name) {
  return failed.get(name);
}

/** Calls `listener` whenever more icons arrive or a load fails. Returns a function that stops it. */
export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
