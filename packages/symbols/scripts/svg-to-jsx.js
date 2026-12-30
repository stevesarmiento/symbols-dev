// Converts SVG files into icon components that match the existing ones in src/icons,
// then adds them to src/index.js and regenerates the typings.
//
//   node scripts/svg-to-jsx.js [inputDir] [--force]
//
// inputDir defaults to ./svg. The component name comes from the file name:
// "square.and.arrow.up.svg" or "square-and-arrow-up.svg" -> IconSquareAndArrowUp.
// Existing components are left alone unless --force is passed.
const fs = require("node:fs/promises");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const EXTENDS_HELPER =
  "function _extends() { _extends = Object.assign ? Object.assign.bind() : function (target) { for (var i = 1; i < arguments.length; i++) { var source = arguments[i]; for (var key in source) { if (Object.prototype.hasOwnProperty.call(source, key)) { target[key] = source[key]; } } } return target; }; return _extends.apply(this, arguments); }";

const SKIPPED_ELEMENTS = new Set(["title", "desc", "metadata", "style", "script"]);
const RENAMED_ATTRIBUTES = { class: "className", "xlink:href": "xlinkHref", "xml:space": "xmlSpace" };

function toComponentName(fileName) {
  const parts = path
    .basename(fileName, path.extname(fileName))
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);
  return "Icon" + parts.map((part) => part[0].toUpperCase() + part.slice(1)).join("");
}

function toPropName(name) {
  if (RENAMED_ATTRIBUTES[name]) return RENAMED_ATTRIBUTES[name];
  if (name.startsWith("data-") || name.startsWith("aria-")) return name;
  return name.replace(/[-:]([a-z])/g, (_, letter) => letter.toUpperCase());
}

function decodeEntities(value) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function parseAttributes(source) {
  const attributes = [];
  const attributeRegex = /([^\s=/]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
  for (const match of source.matchAll(attributeRegex)) {
    attributes.push([match[1], decodeEntities(match[3] ?? match[4] ?? "")]);
  }
  return attributes;
}

// Minimal SVG reader: elements and attributes only. Text content is ignored.
function parseSvg(source) {
  const cleaned = source
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\?[\s\S]*?\?>/g, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "");

  const root = { name: "#root", attributes: [], children: [] };
  const stack = [root];
  const tagRegex = /<(\/?)([A-Za-z][\w:.-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;

  for (const match of cleaned.matchAll(tagRegex)) {
    const [, closing, name, rest] = match;
    if (closing) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    const selfClosing = /\/\s*$/.test(rest);
    const node = { name, attributes: parseAttributes(rest), children: [] };
    stack[stack.length - 1].children.push(node);
    if (!selfClosing) stack.push(node);
  }

  const svg = root.children.find((child) => child.name === "svg");
  if (!svg) throw new Error("no <svg> root element");
  return svg;
}

function parseStyle(value) {
  const entries = [];
  for (const declaration of value.split(";")) {
    const index = declaration.indexOf(":");
    if (index === -1) continue;
    const key = declaration.slice(0, index).trim();
    const styleValue = declaration.slice(index + 1).trim();
    if (key && styleValue) entries.push([toPropName(key), styleValue]);
  }
  return entries;
}

function renderProps(node, indent) {
  const lines = [];
  for (const [name, value] of node.attributes) {
    if (name === "xmlns" || name.startsWith("xmlns:") || name === "version") continue;
    // Colour comes from the root <svg>, so per-shape fills are dropped ("none" is kept).
    if (name === "fill" && value !== "none") continue;
    if (name === "style") {
      const style = parseStyle(value);
      if (style.length === 0) continue;
      const styleLines = style.map(([key, styleValue]) => `${indent}    ${key}: ${JSON.stringify(styleValue)}`);
      lines.push(`${indent}  style: {\n${styleLines.join(",\n")}\n${indent}  }`);
      continue;
    }
    const prop = toPropName(name);
    const key = /^[A-Za-z_$][\w$]*$/.test(prop) ? prop : JSON.stringify(prop);
    lines.push(`${indent}  ${key}: ${JSON.stringify(value)}`);
  }
  return lines.length ? `{\n${lines.join(",\n")}\n${indent}}` : "null";
}

function renderElement(node) {
  const children = node.children.filter((child) => !SKIPPED_ELEMENTS.has(child.name)).map(renderElement);
  const parts = [JSON.stringify(node.name), renderProps(node, ""), ...children];
  return `/*#__PURE__*/React.createElement(${parts.join(", ")})`;
}

function getDimensions(svg) {
  const attributes = Object.fromEntries(svg.attributes);
  const viewBoxParts = (attributes.viewBox || "").trim().split(/[\s,]+/).filter(Boolean);
  const number = (value) => (value === undefined ? undefined : String(value).replace(/px$/, ""));
  const width = number(attributes.width) ?? viewBoxParts[2];
  const height = number(attributes.height) ?? viewBoxParts[3];
  if (!width || !height) throw new Error("svg needs a viewBox or width/height");
  const viewBox = viewBoxParts.length === 4 ? viewBoxParts.join(" ") : `0 0 ${width} ${height}`;
  return { width, height, viewBox };
}

function convertSvg(source, componentName) {
  const svg = parseSvg(source);
  const { width, height, viewBox } = getDimensions(svg);
  const children = svg.children.filter((child) => !SKIPPED_ELEMENTS.has(child.name)).map(renderElement);
  const childArguments = children.length ? `, ${children.join(", ")}` : "";

  return `${EXTENDS_HELPER}
import React from 'react';
export const ${componentName} = /*#__PURE__*/React.forwardRef((props, ref) => /*#__PURE__*/React.createElement("svg", _extends({
  ref: ref,
  width: props.width || ${JSON.stringify(width)},
  height: props.height || ${JSON.stringify(height)},
  viewBox: ${JSON.stringify(viewBox)},
  fill: props.fill || "'none' || '#000000",
  stroke: props.stroke || "none",
  strokeWidth: props.strokeWidth || "2",
  strokeLinecap: props.strokeLinecap || "round",
  strokeLinejoin: props.strokeLinejoin || "round"
}, props)${childArguments}));
${componentName}.displayName = '${componentName}';`;
}

async function main() {
  const packageRoot = path.resolve(__dirname, "..");
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const inputDir = path.resolve(args.find((arg) => !arg.startsWith("--")) ?? path.join(packageRoot, "svg"));
  const iconsDir = path.join(packageRoot, "src", "icons");
  const indexPath = path.join(packageRoot, "src", "index.js");

  const svgFiles = (await fs.readdir(inputDir)).filter((file) => file.toLowerCase().endsWith(".svg")).sort();
  if (svgFiles.length === 0) throw new Error(`No .svg files found in ${inputDir}`);

  // Compare case-insensitively: macOS would otherwise let IconFoo.js overwrite Iconfoo.js.
  const existingByLowerName = new Map(
    (await fs.readdir(iconsDir)).map((file) => [path.basename(file, ".js").toLowerCase(), path.basename(file, ".js")]),
  );
  let indexSource = await fs.readFile(indexPath, "utf8");
  const exported = new Set(Array.from(indexSource.matchAll(/export\s+\{\s*(Icon\w+)\s*\}/g), (match) => match[1]));

  const written = [];
  const skipped = [];
  const failed = [];
  const newExports = [];

  for (const file of svgFiles) {
    const componentName = toComponentName(file);
    const existing = existingByLowerName.get(componentName.toLowerCase());
    if (existing && (existing !== componentName || !force)) {
      skipped.push(`${file} (${existing} already exists)`);
      continue;
    }
    try {
      const source = await fs.readFile(path.join(inputDir, file), "utf8");
      await fs.writeFile(path.join(iconsDir, `${componentName}.js`), convertSvg(source, componentName), "utf8");
      existingByLowerName.set(componentName.toLowerCase(), componentName);
      written.push(componentName);
      if (!exported.has(componentName)) {
        exported.add(componentName);
        newExports.push(`export { ${componentName} } from './icons/${componentName}';\n`);
      }
    } catch (error) {
      failed.push(`${file}: ${error.message}`);
    }
  }

  if (newExports.length > 0) {
    if (!indexSource.endsWith("\n")) indexSource += "\n";
    await fs.writeFile(indexPath, indexSource + newExports.join(""), "utf8");
  }
  if (written.length > 0) {
    execFileSync(process.execPath, [path.join(__dirname, "generate-types-index.js")], { stdio: "inherit" });
  }

  console.log(`converted ${written.length}, added ${newExports.length} exports, skipped ${skipped.length}, failed ${failed.length}`);
  for (const line of skipped) console.log(`  skipped ${line}`);
  for (const line of failed) console.error(`  failed  ${line}`);
  if (failed.length > 0) process.exitCode = 1;
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { convertSvg, toComponentName };
