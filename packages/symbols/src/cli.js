#!/usr/bin/env node
import { symbols } from "./metadata.js";
import { search } from "./search.js";

const USAGE = `Usage:
  symbols-react find <words>   Find symbols by name or meaning
  symbols-react info <name>    Show how to import and combine one symbol

Options for find:
  --limit <n>       Most results to print (default 12)
  --category <id>   Only symbols in a category, such as weather
  --json            Print the results as JSON
`;

function describe(symbol) {
  const notes = [];
  if (symbol.container) notes.push("container");
  if (symbol.locales) notes.push(`localized: ${symbol.locales.join(" ")}`);
  if (symbol.notice) notes.push("restricted");
  if (symbol.aliasOf) notes.push(`renamed to ${symbol.aliasOf}`);
  return notes.length ? `  (${notes.join(", ")})` : "";
}

function find(args) {
  const words = [];
  const options = { limit: 12 };
  let json = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--json") json = true;
    else if (args[i] === "--limit") options.limit = Number(args[++i]) || options.limit;
    else if (args[i] === "--category") options.category = args[++i];
    else words.push(args[i]);
  }
  if (words.length === 0) return fail(USAGE);

  const results = search(words.join(" "), options);
  if (json) return console.log(JSON.stringify(results, null, 2));
  if (results.length === 0) return fail(`No symbol matches "${words.join(" ")}".`);

  const width = Math.max(...results.map((symbol) => symbol.name.length));
  for (const symbol of results) console.log(`${symbol.name.padEnd(width)}  ${symbol.component}${describe(symbol)}`);
}

function info(args) {
  const wanted = (args[0] || "").trim();
  const symbol = symbols.find((entry) => entry.name === wanted || entry.component === wanted);
  if (!symbol) {
    const close = search(wanted, { limit: 5 }).map((entry) => entry.name);
    return fail(`No symbol named "${wanted}".${close.length ? ` Close: ${close.join(", ")}` : ""}`);
  }

  const lines = [
    `${symbol.name}`,
    "",
    `  import { ${symbol.component} } from "symbols-react";`,
    `  import { ${symbol.component} } from "symbols-react/icons/${symbol.name}";`,
    `  <Icon name="${symbol.name}" />   // from "symbols-react/dynamic"`,
    "",
    `  categories: ${symbol.categories.join(", ") || "none"}`,
  ];
  if (symbol.aliasOf) lines.push(`  deprecated: renamed to ${symbol.aliasOf}`);
  if (symbol.notice) lines.push(`  restricted: ${symbol.notice}`, "  composition: none. This symbol is shown as drawn.");
  else lines.push(`  composition: badge, slash${symbol.container ? ", contains" : ""}; usable as a badge or inside a container`);
  if (symbol.locales) lines.push(`  localized: ${symbol.locales.join(", ")}  (import from "symbols-react/localized/${symbol.name}")`);
  console.log(lines.join("\n"));
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

const [command, ...rest] = process.argv.slice(2);
if (command === "find") find(rest);
else if (command === "info") info(rest);
else if (!command || command === "help" || command === "--help" || command === "-h") console.log(USAGE);
else fail(`Unknown command "${command}".\n\n${USAGE}`);
