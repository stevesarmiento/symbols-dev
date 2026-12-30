// Generates dist/ from the SVG sources in svg/.
//
//   node scripts/build.mjs
//
// svg/sf      Apple's symbols, with their manifest.csv
// svg/custom  Our own icons, in the same format
//
// To add an icon, drop its SVG into svg/custom, add a row to svg/custom/manifest.csv
// and rebuild. An SVG may contain only <path> elements.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(packageRoot, "dist");
const iconsDir = path.join(distDir, "icons");

const SOURCES = [
  { dir: "svg/sf", custom: false },
  { dir: "svg/custom", custom: true },
];

// Names 1.x exported that no source file produces. Kept so upgrades don't break imports.
const LEGACY_EXPORTS = {
  IconSharedWithYouCircleSlash: "sharedwithyou.circle.slash",
};

// Manifest categories that describe rendering features, not subject matter.
const FEATURES = new Set(["multicolor", "variable"]);
// Marks symbols new in the latest SF Symbols release. `since` already covers it.
const IGNORED_CATEGORIES = new Set(["whatsnew"]);

// Suffixes SF Symbols uses for a symbol redrawn for a script, or mirrored for
// right-to-left text: "text.bubble.rtl", "character.ar".
const LOCALE_SUFFIXES = new Set([
  "rtl", "ar", "bn", "el", "gu", "he", "hi", "ja", "km", "kn", "ko", "ml", "mni", "mr", "my", "or", "pa", "ru", "sat", "si", "ta", "te", "th", "zh",
]);

const COORDINATE_DECIMALS = 2;

// Symbols per lazily loaded group in \`symbols-react/dynamic\`.
const GROUP_SIZE = Number(process.env.SYMBOLS_GROUP_SIZE) || 32;

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const [header, ...records] = rows;
  return records.map((record) => Object.fromEntries(header.map((key, index) => [key, record[index] ?? ""])));
}

function toComponentName(name) {
  const parts = name.split(/[^A-Za-z0-9]+/).filter(Boolean);
  return "Icon" + parts.map((part) => part[0].toUpperCase() + part.slice(1)).join("");
}

function formatNumber(value) {
  const rounded = Number(Number(value).toFixed(COORDINATE_DECIMALS));
  if (Object.is(rounded, -0) || rounded === 0) return "0";
  return String(rounded).replace(/^(-?)0\./, "$1.");
}

// Rounds coordinates and drops separators the path grammar doesn't need.
// Sources use absolute commands only, so rounding can't accumulate.
function minifyPath(d, file) {
  const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi);
  if (!tokens) throw new Error(`${file}: empty path`);

  let out = "";
  let previous = "";
  for (const token of tokens) {
    if (/^[A-Za-z]$/.test(token)) {
      if (!"MLHVCQZ".includes(token)) throw new Error(`${file}: unsupported path command "${token}"`);
      out += token;
      previous = "";
      continue;
    }
    const number = formatNumber(token);
    // A separator is needed unless the next number starts with a sign, or starts
    // with a point and the previous number already contains one.
    const needsSeparator =
      previous !== "" && !number.startsWith("-") && !(number.startsWith(".") && previous.includes("."));
    out += (needsSeparator ? " " : "") + number;
    previous = number;
  }
  return out;
}

function parseAttributes(source) {
  return Object.fromEntries(Array.from(source.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g), (match) => [match[1], match[2]]));
}

function parseSvg(source, file) {
  const root = source.match(/<svg\b([^>]*)>/);
  if (!root) throw new Error(`${file}: no <svg> element`);

  const viewBox = (parseAttributes(root[1]).viewBox ?? "").trim().split(/[\s,]+/).map(Number);
  if (viewBox.length !== 4 || viewBox.some(Number.isNaN)) throw new Error(`${file}: missing or invalid viewBox`);
  if (viewBox[0] !== 0 || viewBox[1] !== 0) throw new Error(`${file}: viewBox must start at 0 0`);

  const elements = Array.from(source.matchAll(/<([A-Za-z][\w:-]*)\b([^>]*?)\/?>/g)).filter((match) => match[1] !== "svg");
  if (elements.length === 0) throw new Error(`${file}: no paths`);

  const paths = elements.map((match) => {
    if (match[1] !== "path") throw new Error(`${file}: unsupported element <${match[1]}>`);
    const { d, "fill-rule": fillRule, ...rest } = parseAttributes(match[2]);
    const unknown = Object.keys(rest);
    if (unknown.length > 0) throw new Error(`${file}: unsupported path attribute "${unknown[0]}"`);
    if (!d) throw new Error(`${file}: path without d`);
    const minified = minifyPath(d, file);
    return fillRule === "evenodd" ? { d: minified, fillRule } : minified;
  });

  // Round the box up so rounding never crops the artwork.
  const ceil = (value) => Math.ceil(value * 100 - 1e-9) / 100;
  return { width: ceil(viewBox[2]), height: ceil(viewBox[3]), paths };
}

// A single-quoted string literal. JSON is full of double quotes, so this needs few escapes.
function quote(text) {
  return `'${text.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\n/g, "\\n")}'`;
}

function renderBody(paths) {
  const entries = paths.map((entry) =>
    typeof entry === "string" ? JSON.stringify(entry) : `{ d: ${JSON.stringify(entry.d)}, fillRule: "evenodd" }`,
  );
  return paths.length === 1 && typeof paths[0] === "string" ? entries[0] : `[${entries.join(", ")}]`;
}

// The fifth createIcon argument and the declared type that goes with it.
function traitsOf(symbol, containers) {
  // A symbol with a usage notice must be shown as drawn, so it takes no composition props.
  if (symbol.notice) return { extra: ", false", type: "IconComponent" };
  const opening = containers[symbol.name];
  if (opening) return { extra: `, ${JSON.stringify(opening)}`, type: "ContainerIcon" };
  return { extra: "", type: "ComposableIcon" };
}

// `root` is true for the declaration in the package root, where a drawing for one
// language is deprecated. Under `symbols-react/icons/` it stays, for use as a badge or contents.
function docComment(symbol, byName, root = false) {
  const lines = [`\`${symbol.name}\`${symbol.since ? ` · SF Symbols ${symbol.since}` : ""}`];
  if (symbol.notice) lines.push("", symbol.notice);
  if (symbol.aliasOf) {
    lines.push("", `@deprecated Renamed to \`${symbol.aliasOf}\`. Use ${byName.get(symbol.aliasOf).component}.`);
  } else if (root && symbol.localizes) {
    // The localized icon picks this drawing from a prop.
    const code = symbol.name.slice(symbol.localizes.length + 1);
    const prop = code === "rtl" ? 'dir="rtl"' : `locale="${code}"`;
    lines.push(
      "",
      `@deprecated Leaves the package root in 3.0. Use ${byName.get(symbol.localizes).component} from \`symbols-react/localized/${symbol.localizes}\` with \`${prop}\`, ` +
        `or import this drawing from \`symbols-react/icons/${symbol.name}\`.`,
    );
  }
  return `/**\n${lines.map((line) => (line ? ` * ${line}` : " *")).join("\n")}\n */`;
}

async function loadSymbols() {
  const symbols = [];
  for (const source of SOURCES) {
    const dir = path.join(packageRoot, source.dir);
    const rows = parseCsv(await fs.readFile(path.join(dir, "manifest.csv"), "utf8"));
    const listed = new Set(rows.map((row) => row["SVG filename"]));
    const onDisk = (await fs.readdir(dir)).filter((file) => file.endsWith(".svg"));
    const unlisted = onDisk.filter((file) => !listed.has(file));
    if (unlisted.length > 0) throw new Error(`${source.dir}: not in manifest.csv: ${unlisted.slice(0, 5).join(", ")}`);

    for (const row of rows) {
      const file = row["SVG filename"];
      const name = file.replace(/\.svg$/, "");
      if (!/^[a-z0-9]+(\.[a-z0-9]+)*$/.test(name)) throw new Error(`${source.dir}/${file}: names are lowercase, dot-separated`);

      const tags = row["Categories"].split(",").map((value) => value.trim()).filter(Boolean);
      const current = row["Current symbol name"];
      const representative = row["Representative file for identical SVGs"].replace(/\.svg$/, "");

      symbols.push({
        name,
        component: toComponentName(name),
        file: path.join(dir, file),
        custom: source.custom,
        since: row["Name release"] || undefined,
        aliasOf: row["Name type"] !== "Current" && current !== name ? current : undefined,
        sameAs: representative !== name ? representative : undefined,
        categories: tags.filter((tag) => !FEATURES.has(tag) && !IGNORED_CATEGORIES.has(tag)),
        features: tags.filter((tag) => FEATURES.has(tag)),
        notice: row["Symbol-specific notice from macOS"] || undefined,
      });
    }
  }
  symbols.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return symbols;
}

function assertUnique(symbols, key, describe) {
  const seen = new Map();
  for (const symbol of symbols) {
    const value = key(symbol);
    if (seen.has(value)) throw new Error(`${describe}: "${symbol.name}" and "${seen.get(value)}" both give "${value}"`);
    seen.set(value, symbol.name);
  }
}

async function main() {
  const symbols = await loadSymbols();
  const byName = new Map(symbols.map((symbol) => [symbol.name, symbol]));
  const containers = JSON.parse(await fs.readFile(path.join(packageRoot, "svg/containers.json"), "utf8"));
  for (const name of Object.keys(containers)) {
    if (!byName.has(name)) throw new Error(`svg/containers.json: no symbol "${name}"`);
    if (byName.get(name).sameAs) throw new Error(`svg/containers.json: "${name}" is a duplicate of ${byName.get(name).sameAs}; measure that one`);
  }
  // A duplicate takes the traits of the artwork it points at.
  for (const symbol of symbols) symbol.traits = traitsOf(symbol.sameAs ? { ...byName.get(symbol.sameAs), notice: symbol.notice } : symbol, containers);

  assertUnique(symbols, (symbol) => symbol.name, "duplicate symbol name");
  assertUnique(symbols, (symbol) => symbol.component, "duplicate component name");

  for (const symbol of symbols) {
    for (const key of ["aliasOf", "sameAs"]) {
      if (symbol[key] && !byName.has(symbol[key])) throw new Error(`${symbol.name}: ${key} "${symbol[key]}" has no SVG`);
    }
    if (symbol.sameAs && byName.get(symbol.sameAs).sameAs) throw new Error(`${symbol.name}: sameAs must point at artwork, not another duplicate`);
  }
  for (const [component, name] of Object.entries(LEGACY_EXPORTS)) {
    if (!byName.has(name)) throw new Error(`legacy export ${component}: no symbol "${name}"`);
    if (symbols.some((symbol) => symbol.component === component)) throw new Error(`legacy export ${component} is now a real symbol`);
  }

  // Link each localized variant to the symbol it localizes.
  for (const symbol of symbols) {
    const cut = symbol.name.lastIndexOf(".");
    const base = byName.get(symbol.name.slice(0, cut));
    const code = symbol.name.slice(cut + 1);
    if (cut > 0 && base && !symbol.custom && LOCALE_SUFFIXES.has(code)) {
      symbol.localizes = base.name;
      (base.variants ??= []).push({ code, symbol });
    }
  }
  const localized = symbols.filter((symbol) => symbol.variants);

  await fs.rm(distDir, { recursive: true, force: true });
  await fs.mkdir(iconsDir, { recursive: true });
  await fs.mkdir(path.join(distDir, "localized"), { recursive: true });

  const writes = [];
  const write = (file, contents) => writes.push(fs.writeFile(path.join(distDir, file), contents, "utf8"));
  let pathBytes = 0;

  for (const symbol of symbols) {
    const doc = docComment(symbol, byName);
    const declaration = `import type { ${symbol.traits.type} } from "../types.js";\n${doc}\nexport declare const ${symbol.component}: ${symbol.traits.type};\n`;
    write(`icons/${symbol.name}.d.ts`, declaration);

    if (symbol.sameAs) {
      // Identical artwork: point at the one module that holds it.
      const target = byName.get(symbol.sameAs);
      const source = await fs.readFile(symbol.file, "utf8");
      if (source !== (await fs.readFile(target.file, "utf8"))) throw new Error(`${symbol.name}: manifest says it matches ${target.name}, but the SVGs differ`);
      write(`icons/${symbol.name}.js`, `export { ${target.component} as ${symbol.component} } from "./${target.name}.js";\n`);
      continue;
    }

    const { width, height, paths } = parseSvg(await fs.readFile(symbol.file, "utf8"), path.relative(packageRoot, symbol.file));
    const body = renderBody(paths);
    pathBytes += body.length;
    write(
      `icons/${symbol.name}.js`,
      `import { createIcon } from "../create-icon.js";\nexport const ${symbol.component} = /*#__PURE__*/ createIcon(${JSON.stringify(symbol.name)}, ${width}, ${height}, ${body}${symbol.traits.extra});\n`,
    );
  }

  // One module per symbol with variants, so an app bundles only the variants of the icons it localizes.
  for (const symbol of localized) {
    const local = (component) => `${component}$`;
    const imports = [symbol, ...symbol.variants.map((variant) => variant.symbol)].map(
      (entry) => `import { ${entry.component} as ${local(entry.component)} } from "../icons/${entry.name}.js";`,
    );
    const variants = symbol.variants.map(({ code, symbol: variant }) => `${code}: ${local(variant.component)}`).join(", ");
    write(
      `localized/${symbol.name}.js`,
      `import { localize } from "../localize.js";\n${imports.join("\n")}\nexport const ${symbol.component} = /*#__PURE__*/ localize(${local(symbol.component)}, { ${variants} });\n`,
    );
    const codes = symbol.variants.map(({ code }) => JSON.stringify(code)).join(" | ");
    write(
      `localized/${symbol.name}.d.ts`,
      `import type { LocalizedIcon } from "../types.js";\nimport type { ${symbol.component} as Base } from "../icons/${symbol.name}.js";\n/**\n * \`${symbol.name}\`, with variants for ${symbol.variants.map(({ code }) => code).join(", ")}.\n */\nexport declare const ${symbol.component}: LocalizedIcon<typeof Base, ${codes}>;\n`,
    );
  }

  const legacy = Object.entries(LEGACY_EXPORTS).map(([component, name]) => ({ component, target: byName.get(name) }));

  write(
    "index.js",
    [
      // Icons only: apps enumerate this module's exports, so nothing else belongs here.
      ...symbols.map((symbol) => `export { ${symbol.component} } from "./icons/${symbol.name}.js";`),
      ...legacy.map(({ component, target }) => `export { ${target.component} as ${component} } from "./icons/${target.name}.js";`),
      "",
    ].join("\n"),
  );

  write(
    "index.d.ts",
    [
      `import type { ComposableIcon, ContainerIcon, IconComponent } from "./types.js";`,
      `export type { BadgePosition, ComposableIcon, CompositionProps, ContainerIcon, ContainerProps, DirectionProps, IconComponent, IconOpening, IconPath, IconProps, LocaleProps, LocalizedIcon } from "./types.js";`,
      "",
      ...symbols.map((symbol) => `${docComment(symbol, byName, true)}\nexport declare const ${symbol.component}: ${symbol.traits.type};`),
      ...legacy.map(
        ({ component, target }) =>
          `/**\n * \`${target.name}\`\n *\n * @deprecated Use ${target.component}.\n */\nexport declare const ${component}: ${target.traits.type};`,
      ),
      "",
    ].join("\n"),
  );

  const metadata = symbols.map((symbol) => ({
    name: symbol.name,
    component: symbol.component,
    categories: symbol.categories,
    ...(symbol.features.length > 0 && { features: symbol.features }),
    ...(symbol.since && { since: symbol.since }),
    ...(symbol.aliasOf && { aliasOf: symbol.aliasOf }),
    ...(symbol.sameAs && { sameAs: symbol.sameAs }),
    ...(symbol.notice && { notice: symbol.notice }),
    ...(symbol.custom && { custom: true }),
    ...(symbol.traits.type === "ContainerIcon" && { container: true }),
    ...(symbol.variants && { locales: symbol.variants.map(({ code }) => code) }),
    ...(symbol.localizes && { localizes: symbol.localizes }),
  }));
  const categories = Array.from(new Set(symbols.flatMap((symbol) => symbol.categories))).sort();

  // `symbols-react/dynamic` loads icons in groups of neighbouring names. One chunk per icon
  // would mean thousands of chunks for a bundler to plan on every route; a few hundred
  // groups keep builds fast, and a list of related icons usually sits in one or two of them.
  const groups = [];
  for (let start = 0; start < symbols.length; start += GROUP_SIZE) groups.push(symbols.slice(start, start + GROUP_SIZE));
  await fs.mkdir(path.join(distDir, "groups"), { recursive: true });
  groups.forEach((group, index) => {
    const imports = group.map((symbol, i) => {
      const source = symbol.sameAs ? byName.get(symbol.sameAs) : symbol;
      return `import { ${source.component} as i${i} } from "../icons/${source.name}.js";`;
    });
    const entries = group.map((symbol, i) => `${JSON.stringify(symbol.name)}: i${i}`);
    write(`groups/${index}.js`, `${imports.join("\n")}\nexport const icons = { __proto__: null, ${entries.join(", ")} };\n`);
  });
  write(
    "loaders.js",
    [
      `// The first symbol name in each group, in order. A name belongs to the last group that starts at or before it.`,
      `export const starts = ${JSON.stringify(groups.map((group) => group[0].name))};`,
      `export const loaders = [\n${groups.map((_, index) => `() => import("./groups/${index}.js")`).join(",\n")}\n];`,
      "",
    ].join("\n"),
  );

  const union = (list) => list.map((symbol) => JSON.stringify(symbol.name)).join(" | ");
  const restricted = symbols.filter((symbol) => symbol.traits.type === "IconComponent");
  const containerSymbols = symbols.filter((symbol) => symbol.traits.type === "ContainerIcon");
  write(
    "names.d.ts",
    [
      `/** The dotted name of every symbol. */`,
      `export type SymbolName = ${union(symbols)};`,
      `/** Symbols that must be shown as drawn. They take no badge, slash or contents. */`,
      `export type RestrictedSymbolName = ${union(restricted)};`,
      `/** Symbols with an opening that another symbol can be placed inside. */`,
      `export type ContainerSymbolName = ${union(containerSymbols)};`,
      `/** Symbols that can be combined with others. */`,
      `export type ComposableSymbolName = Exclude<SymbolName, RestrictedSymbolName>;`,
      "",
    ].join("\n"),
  );

  // Every search keyword has to describe part of a real symbol name.
  const { keywords } = await import(pathToFileURL(path.join(packageRoot, "src/keywords.js")).href);
  const dottedNames = symbols.map((symbol) => `.${symbol.name}.`);
  const unmatched = Object.keys(keywords).filter((key) => !dottedNames.some((name) => name.includes(`.${key}.`)));
  if (unmatched.length > 0) throw new Error(`src/keywords.js: no symbol name contains ${unmatched.join(", ")}`);

  const { version } = JSON.parse(await fs.readFile(path.join(packageRoot, "package.json"), "utf8"));
  const facts = {
    count: symbols.length.toLocaleString("en-US"),
    custom: symbols.filter((symbol) => symbol.custom).length,
    version,
    containers: containerSymbols.filter((symbol) => !symbol.aliasOf).length,
    containerNames: containerSymbols.filter((symbol) => !symbol.aliasOf).map((symbol) => `\`${symbol.name}\``).join(", "),
    restricted: restricted.length.toLocaleString("en-US"),
    localized: localized.length,
    categories: categories.join(", "),
  };
  const guide = (await fs.readFile(path.join(packageRoot, "src/llms.txt"), "utf8")).replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in facts)) throw new Error(`src/llms.txt: unknown placeholder {{${key}}}`);
    return facts[key];
  });
  write("llms.txt", guide);
  write(
    "metadata.js",
    // One string for JSON.parse: engines read JSON several times faster than the same data as code.
    `export const categories = ${JSON.stringify(categories)};\nexport const symbols = /*#__PURE__*/ JSON.parse(${quote(JSON.stringify(metadata))});\n`,
  );

  const copied = [
    "create-icon.js", "create-icon.d.ts", "localize.js", "localize.d.ts", "dynamic.js", "dynamic-icon.js", "load.js", "dynamic.d.ts",
    "search.js", "search.d.ts", "keywords.js", "cli.js", "types.d.ts", "metadata.d.ts",
  ];
  for (const file of copied) {
    writes.push(fs.copyFile(path.join(packageRoot, "src", file), path.join(distDir, file)));
  }

  await Promise.all(writes);
  await fs.chmod(path.join(distDir, "cli.js"), 0o755);

  const artwork = symbols.filter((symbol) => !symbol.sameAs).length;
  console.log(
    `built ${symbols.length} symbols (${artwork} with artwork, ${symbols.length - artwork} re-exports, ` +
      `${symbols.filter((symbol) => symbol.aliasOf).length} deprecated aliases, ${symbols.filter((symbol) => symbol.localizes).length} deprecated language variants, ` +
      `${localized.length} localized), ${(pathBytes / 1e6).toFixed(1)} MB of path data`,
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
