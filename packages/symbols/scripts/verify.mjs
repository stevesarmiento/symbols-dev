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
import { Writable } from "node:stream";
import { renderToPipeableStream, renderToStaticMarkup } from "react-dom/server";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// React reports problems such as unknown attributes and missing keys through console.error.
const reactWarnings = [];
console.error = (...args) => reactWarnings.push(args.map(String).join(" "));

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
assert.match(render({ size: 24 }), /width="24" height="24"/, "size gives a square box");
assert.match(render({ size: "1.5em" }), /width="1\.5em" height="1\.5em"/);
assert.match(render({ size: 24, width: 32 }), /width="32" fill="currentColor" height="24"/, "an explicit dimension wins over size");
assert.doesNotMatch(render({ size: 24 }), /size=/, "size is not passed on to the <svg>");
assert.match(render({ size: 24, badge: icons.IconPlus }), /^<svg viewBox="0 0 26\.34 19\.62" fill="currentColor" width="24" height="24"/, "and applies to composed icons");
assert.match(render({ stroke: "red" }), /stroke="red"/);
assert.doesNotMatch(render({ stroke: "red" }), /stroke-(width|linecap|linejoin)/, "a stroke comes with no defaults");
assert.doesNotMatch(render({}), /stroke/);
assert.equal(icons.IconFolder.displayName, "IconFolder");
assert.equal(icons.Icon00CircleFill.displayName, "Icon00CircleFill");

const custom = createIcon("my.icon", 20, 10, ["M0 0H20V10H0Z", { d: "M5 2H15V8H5Z", fillRule: "evenodd" }]);
assert.equal(
  renderToStaticMarkup(createElement(custom)),
  '<svg viewBox="0 0 20 10" fill="currentColor" width="1em" height="0.5em" aria-hidden="true"><path d="M0 0H20V10H0Z"></path><path d="M5 2H15V8H5Z" fill-rule="evenodd"></path></svg>',
);

// Composition.
const compose = (component, props) => renderToStaticMarkup(createElement(component, props));
const plainFolder = render({});

const badged = compose(icons.IconFolder, { badge: icons.IconPlus });
assert.match(badged, /^<svg viewBox="0 0 26\.34 19\.62" fill="currentColor" width="1\.317em" height="0\.981em" aria-hidden="true"><mask id="[^"]+" fill="#fff" stroke="none">/, "a badge widens the box to fit");
assert.match(badged, /<circle cx="21\.38" cy="14\.66" r="6\.29" fill="#000"><\/circle><circle cx="21\.38" cy="14\.66" r="4\.96" fill="#fff"><\/circle><g transform="[^"]+" fill="#000" stroke="#000"/, "the glyph is cut out of a filled circle");
assert.match(badged, /<rect x="0" y="0" width="26\.34" height="19\.62" stroke="none" mask="url\(#[^)]+\)"><\/rect><\/svg>$/);
assert.match(compose(icons.IconFolder, { badge: icons.IconPlus, badgePosition: "top-left" }), /<circle cx="0\.79" cy="3\.22"/);
assert.match(compose(icons.IconFolder, { badge: true }), /r="4\.72" fill="#000"><\/circle><circle [^>]*r="3\.39" fill="#fff"><\/circle><\/mask>/, "true gives a dot");
assert.match(compose(icons.IconFolder, { badge: icons.IconPlusCircleFill }), /r="6\.29" fill="#000"><\/circle><g transform="[^"]+" fill="#fff">/, "a circle symbol is used as drawn");

const slashed = compose(icons.IconBell, { slash: true });
assert.match(slashed, /stroke="#000" stroke-width="4\.16" stroke-linecap="round"><\/path><path d="([^"]+)" fill="none" stroke="#fff" stroke-width="1\.5"/);

assert.match(compose(icons.IconCircle, { contains: icons.IconHeart }), /<g transform="translate\([\d. ]+\) scale\(0\.\d+\)" fill="#fff" stroke="#fff"/, "drawn inside an outline");
assert.match(compose(icons.IconCircleFill, { contains: icons.IconHeartFill }), /<g transform="translate\([\d. ]+\) scale\(0\.\d+\)" fill="#000"><path/, "cut out of a filled container, and not thickened");

// Props that don't apply are dropped, never passed on to the <svg>.
assert.equal(compose(icons.IconFolder, { badge: false, slash: false, badgePosition: "top-left" }), plainFolder);
assert.equal(compose(icons.IconHeart, { contains: icons.IconFolder }), compose(icons.IconHeart, {}), "a symbol without an opening ignores contains");
assert.equal(compose(icons.IconCircle, { contains: icons.IconIphone }), compose(icons.IconCircle, {}), "and a container ignores a restricted symbol");
assert.equal(compose(icons.IconIphone, { slash: true, badge: icons.IconPlus }), compose(icons.IconIphone, {}), "restricted symbols stay as drawn");
assert.equal(compose(icons.IconFolder, { badge: icons.IconIphone }), plainFolder, "and can't be used as a badge");
assert.match(compose(icons.IconFolder, { slash: true, className: "size-4", fill: "red", "aria-label": "Hidden" }), /^<svg viewBox="[^"]+" class="size-4" fill="red" aria-label="Hidden" width=/, "svg props still apply");

// Metadata marks the containers, and each one has an opening.
for (const symbol of symbols.filter((entry) => entry.container)) {
  assert.notEqual(compose(icons[symbol.component], { contains: icons.IconHeart }), compose(icons[symbol.component], {}), `${symbol.name} takes contents`);
}

// Localized icons.
const { IconTextBubble } = await import("symbols-react/localized/text.bubble");
const { IconCharacter } = await import("symbols-react/localized/character");
const { Icon0Circle } = await import("symbols-react/localized/0.circle");
const plain = (name) => compose(icons[name], {});

assert.deepEqual(IconTextBubble.locales, ["rtl"]);
assert.equal(compose(IconTextBubble, {}), plain("IconTextBubble"));
assert.equal(compose(IconTextBubble, { dir: "rtl" }), plain("IconTextBubbleRtl"));
assert.equal(compose(IconTextBubble, { locale: "ar-EG" }), plain("IconTextBubbleRtl"), "a right-to-left language selects the mirrored drawing");
assert.equal(compose(IconTextBubble, { locale: "he", dir: "ltr" }), plain("IconTextBubble"), "an explicit direction wins over the language's");
assert.equal(compose(IconTextBubble, { locale: "fr" }), plain("IconTextBubble"));
assert.equal(compose(IconCharacter, { locale: "ja-JP" }), plain("IconCharacterJa"));
assert.equal(compose(IconCharacter, { locale: "zh_Hant" }), plain("IconCharacterZh"));
assert.equal(compose(Icon0Circle, { locale: "ar" }), plain("Icon0CircleAr"), "a drawing for the language wins over mirroring");
assert.equal(compose(Icon0Circle, { locale: "hi", className: "size-4" }), compose(icons.Icon0CircleHi, { className: "size-4" }), "other props pass through");
assert.equal(compose(IconTextBubble, { dir: "rtl", slash: true }), compose(icons.IconTextBubbleRtl, { slash: true }), "and so does composition");
assert.equal(IconTextBubble.displayName, "IconTextBubble");

// A drawing for one language is deprecated in the package root, in favour of the localized
// icon. Its own path stays, since a badge or contents has to be a drawing.
const rootTypes = await fs.readFile(path.join(packageRoot, "dist/index.d.ts"), "utf8");
assert.ok(rootTypes.includes('Use Icon0Circle from `symbols-react/localized/0.circle` with `locale="ar"`, or import this drawing from `symbols-react/icons/0.circle.ar`.\n */\nexport declare const Icon0CircleAr:'));
assert.ok(rootTypes.includes('Use IconTextBubble from `symbols-react/localized/text.bubble` with `dir="rtl"`, or import this drawing from `symbols-react/icons/text.bubble.rtl`.\n */\nexport declare const IconTextBubbleRtl:'));
assert.doesNotMatch(rootTypes.slice(rootTypes.indexOf("`0.circle`"), rootTypes.indexOf("export declare const Icon0Circle:")), /@deprecated/);
assert.doesNotMatch(await fs.readFile(path.join(packageRoot, "dist/icons/0.circle.ar.d.ts"), "utf8"), /@deprecated/);
const { Icon0CircleAr: arabicZero } = await import("symbols-react/icons/0.circle.ar");
assert.equal(arabicZero, icons.Icon0CircleAr);
assert.match(await fs.readFile(path.join(packageRoot, "dist/icons/doc.d.ts"), "utf8"), /@deprecated Renamed to `document`/);

for (const symbol of symbols.filter((entry) => entry.locales)) {
  for (const code of symbol.locales) {
    const variant = symbols.find((entry) => entry.name === `${symbol.name}.${code}`);
    assert.equal(variant?.localizes, symbol.name, `${symbol.name}: ${code} variant`);
  }
}

// Icons by name. They load on demand, so render through a stream that waits for them.
const { Icon, loadIcon } = await import("symbols-react/dynamic");
const settled = (element) =>
  new Promise((resolve, reject) => {
    let html = "";
    const sink = new Writable({
      write(chunk, _encoding, done) {
        html += chunk;
        done();
      },
      final(done) {
        // Drop the markers React leaves around a Suspense boundary.
        resolve(html.replace(/<!--\/?\$[^>]*-->/g, ""));
        done();
      },
    });
    const stream = renderToPipeableStream(element, { onAllReady: () => stream.pipe(sink), onError: reject });
  });
const named = (props) => settled(createElement(Icon, props));

assert.equal(await loadIcon("folder.badge.plus"), IconFolderBadgePlus, "the same component as the import");
assert.equal(await loadIcon("doc"), icons.IconDoc, "a duplicate loads the artwork it shares");
await assert.rejects(loadIcon("no.such.symbol"), /no symbol named "no.such.symbol"/);
await assert.rejects(loadIcon("constructor"), /no symbol named/);

assert.equal(await named({ name: "heart" }), plain("IconHeart"));
assert.equal(await named({ name: "heart", className: "size-4", fill: "red" }), compose(icons.IconHeart, { className: "size-4", fill: "red" }));
assert.equal(await named({ name: "heart", size: 24 }), compose(icons.IconHeart, { size: 24 }));
assert.equal(await named({ name: "folder", badge: "plus" }), compose(icons.IconFolder, { badge: icons.IconPlus }));
assert.equal(await named({ name: "folder", badge: "plus", badgePosition: "top-left", slash: true }), compose(icons.IconFolder, { badge: icons.IconPlus, badgePosition: "top-left", slash: true }));
assert.equal(await named({ name: "bell", badge: true }), compose(icons.IconBell, { badge: true }));
assert.equal(await named({ name: "circle", contains: "heart" }), compose(icons.IconCircle, { contains: icons.IconHeart }));
assert.equal(await named({ name: "iphone", badge: "plus" }), plain("IconIphone"), "a restricted symbol is shown as drawn");
assert.equal(
  renderToStaticMarkup(createElement(Icon, { name: "airplane", className: "size-4" })).replace(/<!--[^>]*-->/g, "").replace(/<template[^>]*><\/template>/g, ""),
  '<svg width="1em" height="1em" class="size-4" aria-hidden="true"></svg>',
  "holds its place until the artwork loads",
);
assert.equal(
  renderToStaticMarkup(createElement(Icon, { name: "airplane", size: 24 })).replace(/<!--[^>]*-->/g, "").replace(/<template[^>]*><\/template>/g, ""),
  '<svg width="24" height="24" aria-hidden="true"></svg>',
  "and takes the same size while it does",
);

await loadIcon("airplane");
assert.equal(
  renderToStaticMarkup(createElement(Icon, { name: "airplane", className: "size-4" })).replace(/<!--[^>]*-->/g, ""),
  compose(icons.IconAirplane, { className: "size-4" }),
  "draws at once when the artwork has loaded",
);
assert.equal(
  renderToStaticMarkup(createElement(Icon, { name: "airplane.circle", badge: "plus" })).replace(/<!--[^>]*-->/g, ""),
  compose(icons.IconAirplaneCircle, { badge: icons.IconPlus }),
  "a neighbour arrived in the same group, so it draws at once too",
);

// Search.
const { search } = await import("symbols-react/search");
const first = (query, options) => search(query, options)[0]?.name;
const top = (query, count = 8) => search(query, { limit: count }).map((symbol) => symbol.name);

assert.equal(first("trash"), "trash");
assert.equal(first("delete"), "trash");
assert.equal(first("search"), "magnifyingglass");
assert.equal(first("magnifying glass"), "magnifyingglass");
assert.equal(first("share"), "square.and.arrow.up");
assert.equal(first("sign out"), "rectangle.portrait.and.arrow.right");
assert.equal(first("user add"), "person.badge.plus");
assert.equal(first("folder plus"), "folder.badge.plus");
assert.equal(first("folder.badge.plus"), "folder.badge.plus");
assert.equal(first("IconFolderBadgePlus"), "folder.badge.plus");
assert.equal(first("notifications"), "bell");
assert.equal(first("doc"), "document", "a deprecated name finds the symbol it was renamed to");
assert.equal(first("doc", { deprecated: true }), "doc");
assert.ok(top("settings").includes("gearshape"));
assert.ok(top("close").includes("xmark"));
assert.ok(search("rain", { category: "weather" }).every((symbol) => symbol.categories.includes("weather")));
assert.equal(search("heart", { limit: 3 }).length, 3);
assert.deepEqual(search(""), []);
assert.deepEqual(search("zzzzqqqq"), []);
assert.ok(search("heart").every((symbol) => !symbol.aliasOf), "deprecated names are folded into their targets");

// Command line.
const cli = (...args) => execFileSync(process.execPath, [path.join(packageRoot, "dist/cli.js"), ...args], { encoding: "utf8" });
assert.match(cli("find", "delete", "--limit", "3"), /^trash\s+IconTrash\n/);
assert.equal(JSON.parse(cli("find", "heart", "--json", "--limit", "2"))[0].name, "heart");
assert.match(cli("info", "circle"), /composition: badge, slash, contains/);
assert.match(cli("info", "IconIphone"), /composition: none/);
assert.throws(() => execFileSync(process.execPath, [path.join(packageRoot, "dist/cli.js"), "info", "nope"], { stdio: "pipe" }));

// The guide for agents has every placeholder filled in.
const guide = await fs.readFile(fileURLToPath(import.meta.resolve("symbols-react/llms.txt")), "utf8");
assert.ok(!guide.includes("{{"), "llms.txt has an unfilled placeholder");
assert.ok(guide.includes(symbols.length.toLocaleString("en-US")));

assert.deepEqual(reactWarnings, [], "React warned while rendering");

// Types resolve through the exports map.
const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc");
execFileSync(process.execPath, [tsc, "-p", packageRoot], { stdio: "inherit" });

console.log(`ok: ${names.length} icons render, ${previous.length} 1.4.0 exports present, types check`);
