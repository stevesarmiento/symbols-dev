// Rasterises icons and compares them. Run after `build`:
//
//   node scripts/visual-diff.mjs                     built icons against their source SVGs
//   node scripts/visual-diff.mjs --baseline <dir>    built icons against an older release
//   node scripts/visual-diff.mjs --compose           composed icons against the variants SF
//                                                    Symbols draws by hand, such as a folder
//                                                    with a plus badge against folder.badge.plus
//
// For --baseline, extract a published version inside this package so it can resolve
// react, for example:
//
//   npm pack symbols-react@1.4.0 && mkdir .baseline && tar -xzf symbols-react-1.4.0.tgz -C .baseline
//   node scripts/visual-diff.mjs --baseline .baseline/package
//
// Options: --sheet <file.png>   writes the worst matches side by side (old | new)
//          --limit <n>          how many go on the sheet (default 60)
//          --only <file>        compare only the names listed in the file, one per line
//          --report <file.json> writes every score
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PIXELS_PER_UNIT = 16;
const XMLNS = "http://www.w3.org/2000/svg";

const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const baselineDir = option("--baseline");
const compose = args.includes("--compose");
const sheetFile = option("--sheet");
const sheetLimit = Number(option("--limit") ?? 60);
const onlyFile = option("--only");
const reportFile = option("--report");

function viewBoxSize(svg) {
  const [, , width, height] = svg.match(/viewBox="([^"]+)"/)[1].trim().split(/[\s,]+/).map(Number);
  return { width, height };
}

// Opaque black artwork at a fixed scale, as an alpha mask.
async function rasterise(svg, pixelSize) {
  const { width, height } = viewBoxSize(svg);
  const size = pixelSize ?? { width: Math.max(1, Math.round(width * PIXELS_PER_UNIT)), height: Math.max(1, Math.round(height * PIXELS_PER_UNIT)) };
  const sized = svg.replace(/<svg\b[^>]*>/, (root) => {
    const kept = root.replace(/\s(?:width|height|fill|xmlns|aria-hidden|stroke[\w-]*)="[^"]*"/g, "");
    return kept.replace("<svg", `<svg xmlns="${XMLNS}" width="${size.width}" height="${size.height}" fill="#000"`);
  });
  const { data, info } = await sharp(Buffer.from(sized)).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

// Bounding box of the ink, so two icons can be compared whatever their margins.
function inkBox(mask) {
  let left = mask.width, top = mask.height, right = -1, bottom = -1;
  for (let y = 0; y < mask.height; y++) {
    for (let x = 0; x < mask.width; x++) {
      if (mask.data[y * mask.width + x] > 0) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  return right < 0 ? null : { left, top, width: right - left + 1, height: bottom - top + 1 };
}

// Overlap of two masks, weighted by coverage so antialiased edges count in proportion.
// 1 is identical. With `align`, their ink boxes are first moved to share a top-left
// corner, which ignores differences in margin. Each mask is scaled to its own peak, so
// artwork drawn at 85% opacity compares equal to the same artwork at 100%.
function overlap(a, b, align) {
  const whole = (mask) => ({ left: 0, top: 0, width: mask.width, height: mask.height });
  const boxA = align ? inkBox(a) : whole(a);
  const boxB = align ? inkBox(b) : whole(b);
  if (!boxA || !boxB) return { score: boxA === boxB ? 1 : 0, sizeDelta: 0 };
  const peak = (mask) => mask.data.reduce((max, value) => (value > max ? value : max), 1);
  const peakA = peak(a);
  const peakB = peak(b);
  const width = Math.max(boxA.width, boxB.width);
  const height = Math.max(boxA.height, boxB.height);
  let difference = 0;
  let union = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const inA = x < boxA.width && y < boxA.height ? a.data[(y + boxA.top) * a.width + x + boxA.left] / peakA : 0;
      const inB = x < boxB.width && y < boxB.height ? b.data[(y + boxB.top) * b.width + x + boxB.left] / peakB : 0;
      difference += Math.abs(inA - inB);
      union += Math.max(inA, inB);
    }
  }
  const sizeDelta = Math.max(Math.abs(boxA.width - boxB.width), Math.abs(boxA.height - boxB.height)) / PIXELS_PER_UNIT;
  return { score: union === 0 ? 1 : 1 - difference / union, sizeDelta };
}

async function mapConcurrent(items, worker) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.max(2, os.cpus().length) }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await worker(items[index]);
      }
    }),
  );
  return results;
}

async function sourceComparisons() {
  const icons = await import("symbols-react");
  const { symbols } = await import("symbols-react/metadata");
  return symbols
    .filter((symbol) => !symbol.sameAs)
    .map((symbol) => ({
      name: symbol.name,
      before: async () => fs.readFile(path.join(packageRoot, symbol.custom ? "svg/custom" : "svg/sf", `${symbol.name}.svg`), "utf8"),
      after: async () => renderToStaticMarkup(createElement(icons[symbol.component])),
    }));
}

async function baselineComparisons(dir) {
  const icons = await import("symbols-react");
  const root = path.resolve(dir);
  const index = await fs.readFile(path.join(root, "src/index.js"), "utf8");
  return Array.from(index.matchAll(/export\s+\{\s*(\w+)\s*\}\s+from\s+['"]\.\/icons\/(\w+)['"]/g), ([, name, file]) => ({
    name,
    before: async () => {
      const module = await import(pathToFileURL(path.join(root, "src/icons", `${file}.js`)).href);
      return renderToStaticMarkup(createElement(module[name]));
    },
    after: async () => (icons[name] ? renderToStaticMarkup(createElement(icons[name])) : null),
  }));
}

// Pairs a hand-drawn variant with the same thing composed from its parts.
async function composeComparisons() {
  const icons = await import("symbols-react");
  const { symbols } = await import("symbols-react/metadata");
  const byName = new Map(symbols.map((symbol) => [symbol.name, symbol]));
  const icon = (name) => {
    const symbol = byName.get(name);
    // Restricted symbols take no composition props, so there is nothing to compare.
    return symbol && !symbol.notice ? icons[symbol.component] : undefined;
  };
  const source = (name) => async () => fs.readFile(path.join(packageRoot, "svg/sf", `${byName.get(name).sameAs ?? name}.svg`), "utf8");
  const render = (component, props) => renderToStaticMarkup(createElement(component, props));

  const comparisons = [];
  for (const { name, custom } of symbols) {
    if (custom) continue;
    let match;
    if ((match = name.match(/^(.+)\.badge\.(plus|minus|checkmark|xmark|questionmark|exclamationmark)$/))) {
      const [base, glyph] = [icon(match[1]), icon(match[2])];
      // SF Symbols picks a corner per symbol, so compare against the closest of the four.
      if (base && glyph) {
        comparisons.push({
          name,
          kind: "badge",
          before: source(name),
          after: async () => ["top-left", "top-right", "bottom-left", "bottom-right"].map((badgePosition) => render(base, { badge: glyph, badgePosition })),
        });
      }
    } else if ((match = name.match(/^(.+)\.slash$/))) {
      const base = icon(match[1]);
      if (base) comparisons.push({ name, kind: "slash", before: source(name), after: async () => render(base, { slash: true }) });
    } else if ((match = name.match(/^(.+)\.(circle|square|rectangle|shield|seal|diamond|hexagon|octagon|app|bubble|capsule)(\.fill)?$/))) {
      // SF Symbols encloses the filled drawing of a symbol when it has one.
      const [inner, container] = [icon(`${match[1]}.fill`) ?? icon(match[1]), icon(match[2] + (match[3] ?? ""))];
      if (inner && container && byName.get(match[2]).container) {
        comparisons.push({ name, kind: "contains", before: source(name), after: async () => render(container, { contains: inner }) });
      }
    }
  }
  return comparisons;
}

async function writeSheet(file, entries) {
  const cell = 96;
  const columns = 10;
  const rows = Math.ceil(entries.length / columns);
  const tiles = [];
  for (const [index, entry] of entries.entries()) {
    for (const [side, svg] of [entry.beforeSvg, entry.afterSvg].entries()) {
      if (!svg) continue;
      const { width, height } = viewBoxSize(svg);
      const scale = (cell - 16) / Math.max(width, height, 28);
      const mask = await rasterise(svg, { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) });
      const ink = await sharp({ create: { width: mask.width, height: mask.height, channels: 3, background: side === 0 ? "#c2410c" : "#111" } })
        .joinChannel(mask.data, { raw: { width: mask.width, height: mask.height, channels: 1 } })
        .png()
        .toBuffer();
      tiles.push({
        input: ink,
        left: (index % columns) * cell * 2 + side * cell + Math.round((cell - mask.width) / 2),
        top: Math.floor(index / columns) * cell + Math.round((cell - mask.height) / 2),
      });
    }
  }
  await sharp({ create: { width: columns * cell * 2, height: Math.max(1, rows) * cell, channels: 3, background: "#fff" } })
    .composite(tiles)
    .png()
    .toFile(file);
}

let comparisons = compose ? await composeComparisons() : baselineDir ? await baselineComparisons(baselineDir) : await sourceComparisons();
const aligned = compose || Boolean(baselineDir);
if (onlyFile) {
  const only = new Set((await fs.readFile(onlyFile, "utf8")).split("\n").filter(Boolean));
  comparisons = comparisons.filter((comparison) => only.has(comparison.name));
}

const results = await mapConcurrent(comparisons, async (comparison) => {
  const [beforeSvg, afterSvgs] = await Promise.all([comparison.before(), comparison.after()]);
  if (!afterSvgs) return { name: comparison.name, score: 0, sizeDelta: 0, missing: true, beforeSvg };
  const before = await rasterise(beforeSvg);
  // A comparison may offer several candidates. Keep the closest.
  let best;
  for (const afterSvg of [afterSvgs].flat()) {
    // Against a source SVG the canvas is the same, so compare on the same pixel grid.
    const after = await rasterise(afterSvg, aligned ? undefined : { width: before.width, height: before.height });
    const result = { name: comparison.name, kind: comparison.kind, ...overlap(before, after, aligned), beforeSvg, afterSvg };
    if (!best || result.score > best.score) best = result;
  }
  return best;
});

results.sort((a, b) => a.score - b.score);
const scores = results.map((result) => result.score);
const count = (predicate) => results.filter(predicate).length;
const percentile = (p) => scores[Math.min(scores.length - 1, Math.floor(scores.length * p))];

console.log(`${compose ? "composed against hand-drawn variants" : baselineDir ? `against ${baselineDir}` : "against source SVGs"}: ${results.length} icons compared`);
if (compose) {
  for (const kind of ["badge", "slash", "contains"]) {
    const ofKind = results.filter((result) => result.kind === kind).map((result) => result.score);
    console.log(`  ${kind.padEnd(8)} ${String(ofKind.length).padStart(4)} pairs  median overlap ${ofKind[Math.floor(ofKind.length / 2)].toFixed(3)}  worst ${ofKind[0].toFixed(3)}`);
  }
}
console.log(`  overlap  min ${scores[0].toFixed(4)}  1% ${percentile(0.01).toFixed(4)}  median ${percentile(0.5).toFixed(4)}`);
console.log(`  missing ${count((r) => r.missing)}  below 0.99: ${count((r) => r.score < 0.99)}  below 0.95: ${count((r) => r.score < 0.95)}  below 0.80: ${count((r) => r.score < 0.8)}`);
console.log(`  size differs by more than 0.25 units: ${count((r) => r.sizeDelta > 0.25)}`);
for (const result of results.slice(0, 25)) {
  console.log(`  ${result.score.toFixed(4)}  ${result.missing ? "(missing) " : ""}${result.name}  size Δ ${result.sizeDelta.toFixed(2)}`);
}

if (reportFile) {
  const report = results.map(({ name, kind, score, sizeDelta, missing }) => ({ name, ...(kind && { kind }), score, sizeDelta, ...(missing && { missing }) }));
  await fs.writeFile(reportFile, JSON.stringify(report, null, 1));
  console.log(`  wrote ${reportFile}`);
}

if (sheetFile) {
  await writeSheet(sheetFile, results.slice(0, sheetLimit));
  console.log(`  wrote ${sheetFile}`);
}

// Source SVGs must match closely. An older release is informational: artwork gets redrawn.
if (!aligned && scores[0] < 0.98) process.exitCode = 1;
