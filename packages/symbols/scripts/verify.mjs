// Checks the built package. Run after `build`:
//
//   node scripts/verify.mjs
//
// Loads dist through the package's own exports map in plain Node, renders every icon,
// confirms nothing 1.x exported has gone missing, and type-checks test/types.tsx.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const icons = await import("symbols-react");
const { symbols, categories } = await import("symbols-react/metadata");
const { IconFolderBadgePlus } = await import("symbols-react/icons/folder.badge.plus");
const { createIcon } = await import("symbols-react/create-icon");

// Every name 1.4.0 exported is still exported.
const previous = (await fs.readFile(path.join(packageRoot, "test/exports-1.4.0.txt"), "utf8")).split("\n").filter(Boolean);
const missing = previous.filter((name) => !(name in icons));
assert.deepEqual(missing, [], `exports removed since 1.4.0: ${missing.slice(0, 10).join(", ")}`);

// Metadata and exports describe the same set.
for (const symbol of symbols) {
  assert.ok(icons[symbol.component], `${symbol.name}: ${symbol.component} is not exported`);
  if (symbol.aliasOf) assert.ok(symbols.some((other) => other.name === symbol.aliasOf), `${symbol.name}: unknown aliasOf`);
}
assert.ok(categories.length > 0);
assert.equal(icons.IconFolderBadgePlus, IconFolderBadgePlus, "subpath and root exports are the same component");

// The root exports icons and nothing else, and every one renders.
const names = Object.keys(icons);
for (const name of names) {
  assert.match(name, /^Icon[A-Za-z0-9]+$/, `unexpected root export ${name}`);
  const markup = renderToStaticMarkup(createElement(icons[name]));
  assert.match(markup, /^<svg viewBox="0 0 [\d.]+ [\d.]+" fill="currentColor" width="[\d.]+em" height="[\d.]+em" aria-hidden="true"><path /, name);
}

// Props.
const render = (props) => renderToStaticMarkup(createElement(icons.IconFolder, props));
assert.match(render({}), /width="1\.109em" height="0\.894em"/, "sizes from the font by default");
assert.match(render({ width: 24, height: 24 }), /width="24" height="24"/);
assert.doesNotMatch(render({ height: 24 }), /width=/, "one dimension leaves the other to the browser");
assert.match(render({ className: "size-4" }), /class="size-4"/);
assert.match(render({ fill: "red" }), /fill="red"/);
assert.doesNotMatch(render({ "aria-label": "Folder" }), /aria-hidden/, "labelled icons are exposed");
assert.match(render({ stroke: "red" }), /stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/);
assert.doesNotMatch(render({}), /stroke/);
assert.equal(icons.IconFolder.displayName, "IconFolder");
assert.equal(icons.Icon00CircleFill.displayName, "Icon00CircleFill");

const custom = createIcon("my.icon", 20, 10, ["M0 0H20V10H0Z", { d: "M5 2H15V8H5Z", fillRule: "evenodd" }]);
assert.equal(
  renderToStaticMarkup(createElement(custom)),
  '<svg viewBox="0 0 20 10" fill="currentColor" width="1em" height="0.5em" aria-hidden="true"><path d="M0 0H20V10H0Z"></path><path d="M5 2H15V8H5Z" fill-rule="evenodd"></path></svg>',
);

// Types resolve through the exports map.
const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc");
execFileSync(process.execPath, [tsc, "-p", packageRoot], { stdio: "inherit" });

console.log(`ok: ${names.length} icons render, ${previous.length} 1.4.0 exports present, types check`);
