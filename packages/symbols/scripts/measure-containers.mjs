// Measures the opening of each container symbol and writes svg/containers.json.
//
//   node scripts/measure-containers.mjs
//
// A container is a symbol another symbol can be placed inside, such as a circle or a
// folder. Its opening is the largest enclosed empty area in its outline, recorded as an
// ellipse or a rectangle. A filled container reuses the opening of its outline.
//
// Run this when a container's artwork changes or to add one to CONTAINERS. The build
// reads the JSON, so the result is committed.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCALE = 24; // pixels per symbol unit
const PAD = 2; // empty pixels around the artwork, so the outside is one connected area

// Outline symbols with one clear interior. Each also covers its ".fill" twin if there is one.
const CONTAINERS = [
  "circle", "square", "rectangle", "rectangle.portrait", "capsule", "capsule.portrait", "oval", "oval.portrait",
  "diamond", "triangle", "hexagon", "octagon", "pentagon", "seal", "shield", "app",
  "folder", "doc", "document", "bubble", "bubble.left", "bubble.right", "cloud", "bag", "heart", "drop",
  "bookmark", "tag", "calendar", "display", "tv", "clipboard", "note", "macwindow", "suitcase", "briefcase",
  "book.closed", "text.page", "shippingbox", "trash", "lock", "house", "bell", "star", "flag", "person.crop.square",
];

async function rasterise(name) {
  const svg = await fs.readFile(path.join(packageRoot, "svg/sf", `${name}.svg`), "utf8");
  const [, , width, height] = svg.match(/viewBox="([^"]+)"/)[1].trim().split(/\s+/).map(Number);
  const pixelWidth = Math.round(width * SCALE);
  const pixelHeight = Math.round(height * SCALE);
  const sized = svg.replace(/<svg\b[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelWidth}" height="${pixelHeight}" viewBox="0 0 ${width} ${height}">`);
  const { data } = await sharp(Buffer.from(sized))
    .extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha()
    .extractChannel(3)
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { ink: data, width: pixelWidth + PAD * 2, height: pixelHeight + PAD * 2, unitsWide: width, unitsHigh: height };
}

// Labels each connected area of empty pixels. Label 1 is the outside.
function labelEmptyAreas({ ink, width, height }) {
  const labels = new Int32Array(width * height);
  const areas = [];
  const stack = [];
  for (let start = 0; start < labels.length; start++) {
    if (labels[start] !== 0 || ink[start] > 127) continue;
    const label = areas.length + 1;
    const area = { label, size: 0, left: width, top: height, right: 0, bottom: 0 };
    stack.push(start);
    labels[start] = label;
    while (stack.length > 0) {
      const index = stack.pop();
      const x = index % width;
      const y = (index - x) / width;
      area.size++;
      if (x < area.left) area.left = x;
      if (x > area.right) area.right = x;
      if (y < area.top) area.top = y;
      if (y > area.bottom) area.bottom = y;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const next = ny * width + nx;
        if (labels[next] === 0 && ink[next] <= 127) {
          labels[next] = label;
          stack.push(next);
        }
      }
    }
    areas.push(area);
  }
  return { labels, areas };
}

// The largest axis-aligned rectangle made only of pixels with this label.
function largestRectangle(labels, width, height, label) {
  const heights = new Int32Array(width + 1);
  let best = { area: 0 };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) heights[x] = labels[y * width + x] === label ? heights[x] + 1 : 0;
    const stack = [];
    for (let x = 0; x <= width; x++) {
      const current = x === width ? 0 : heights[x];
      while (stack.length > 0 && heights[stack[stack.length - 1]] >= current) {
        const tall = heights[stack.pop()];
        const left = stack.length > 0 ? stack[stack.length - 1] + 1 : 0;
        const area = tall * (x - left);
        if (area > best.area) best = { area, left, right: x - 1, top: y - tall + 1, bottom: y };
      }
      stack.push(x);
    }
  }
  return best;
}

// The largest ellipse centred on the area's centroid that stays inside it.
function largestEllipse(labels, width, interior) {
  let sumX = 0;
  let sumY = 0;
  for (let index = 0; index < labels.length; index++) {
    if (labels[index] === interior.label) {
      sumX += index % width;
      sumY += Math.floor(index / width);
    }
  }
  const centreX = sumX / interior.size;
  const centreY = sumY / interior.size;
  const inside = (x, y) => labels[Math.round(y) * width + Math.round(x)] === interior.label;
  const fits = (halfWidth, halfHeight) => {
    for (let step = 0; step < 72; step++) {
      const angle = (step / 72) * Math.PI * 2;
      for (const along of [1, 0.66, 0.33]) {
        if (!inside(centreX + Math.cos(angle) * halfWidth * along, centreY + Math.sin(angle) * halfHeight * along)) return false;
      }
    }
    return true;
  };
  let halfWidth = Math.min(centreX - interior.left, interior.right - centreX);
  let halfHeight = Math.min(centreY - interior.top, interior.bottom - centreY);
  while (halfWidth > 1 && halfHeight > 1 && !fits(halfWidth, halfHeight)) {
    halfWidth *= 0.985;
    halfHeight *= 0.985;
  }
  return { centreX, centreY, halfWidth, halfHeight, area: Math.PI * halfWidth * halfHeight };
}

function measure(raster) {
  const { labels, areas } = labelEmptyAreas(raster);
  const interior = areas.slice(1).sort((a, b) => b.size - a.size)[0];
  if (!interior) return null;

  const ellipse = largestEllipse(labels, raster.width, interior);
  const box = largestRectangle(labels, raster.width, raster.height, interior.label);
  const rectangle = {
    centreX: (box.left + box.right) / 2,
    centreY: (box.top + box.bottom) / 2,
    halfWidth: (box.right - box.left + 1) / 2,
    halfHeight: (box.bottom - box.top + 1) / 2,
    area: box.area,
  };
  const rectangular = rectangle.area > ellipse.area;
  const { centreX, centreY, halfWidth, halfHeight, area } = rectangular ? rectangle : ellipse;

  const units = (pixels) => Math.round((pixels / SCALE) * 100) / 100;
  return {
    opening: [units(centreX - PAD + 0.5), units(centreY - PAD + 0.5), units(halfWidth), units(halfHeight), rectangular ? 1 : 0],
    share: area / (raster.width * raster.height),
  };
}

// Symbols with artwork of their own. The first five manifest columns never contain a comma.
const manifest = await fs.readFile(path.join(packageRoot, "svg/sf/manifest.csv"), "utf8");
const artwork = new Set(
  manifest
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.split(","))
    .filter((fields) => fields.length >= 5 && fields[0] === fields[4])
    .map((fields) => fields[0].replace(/\.svg$/, "")),
);
// A name that only repeats another symbol's artwork takes that symbol's opening in the build.
const exists = async (name) => artwork.has(name);

const result = {};
for (const name of CONTAINERS) {
  if (!(await exists(name))) {
    console.log(`skipped ${name}: no artwork of its own`);
    continue;
  }
  const measured = measure(await rasterise(name));
  // An opening much smaller than the symbol leaves no room to read what's inside.
  if (!measured || measured.share < 0.25) {
    console.log(`skipped ${name}: opening covers ${measured ? Math.round(measured.share * 100) : 0}% of the symbol`);
    continue;
  }
  result[name] = measured.opening;
  if (await exists(`${name}.fill`)) result[`${name}.fill`] = [...measured.opening, 1];
  console.log(`${name.padEnd(22)} ${measured.opening[4] ? "rect   " : "ellipse"} centre ${measured.opening[0]},${measured.opening[1]}  half ${measured.opening[2]}×${measured.opening[3]}  ${Math.round(measured.share * 100)}%`);
}

const lines = Object.entries(result).map(([name, opening]) => `  ${JSON.stringify(name)}: ${JSON.stringify(opening)}`);
await fs.writeFile(path.join(packageRoot, "svg/containers.json"), `{\n${lines.join(",\n")}\n}\n`);
console.log(`wrote svg/containers.json: ${Object.keys(result).length} containers`);
