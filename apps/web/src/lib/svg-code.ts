// Turns a drawn icon into the source of a standalone React component, for people who
// want the SVG itself and not the package.

const ATTRIBUTE_NAMES: Record<string, string> = {
  class: "className",
  "fill-rule": "fillRule",
  "clip-rule": "clipRule",
  "fill-opacity": "fillOpacity",
  "stroke-width": "strokeWidth",
  "stroke-linecap": "strokeLinecap",
  "stroke-linejoin": "strokeLinejoin",
};

function jsxAttributeName(name: string) {
  if (ATTRIBUTE_NAMES[name]) return ATTRIBUTE_NAMES[name];
  if (name.startsWith("aria-") || name.startsWith("data-")) return name;
  return name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

function serializeElement(element: Element, indent: number): string {
  const pad = " ".repeat(indent);
  const attributes = Array.from(element.attributes).map(({ name, value }) => {
    // The mask's id is made per instance in the component, so it never clashes on a page.
    if (name === "id" && element.tagName === "mask") return "id={maskId}";
    if (name === "mask") return "mask={`url(#${maskId})`}";
    return `${jsxAttributeName(name)}=${JSON.stringify(value)}`;
  });
  const open = `${pad}<${element.tagName}${attributes.length ? ` ${attributes.join(" ")}` : ""}`;
  const children = Array.from(element.children);
  if (children.length === 0) return `${open} />`;
  return `${open}>\n${children.map((child) => serializeElement(child, indent + 2)).join("\n")}\n${pad}</${element.tagName}>`;
}

/**
 * The source of a component that draws what `svg` shows. `usage` is a few lines saying
 * how to get the same icon from the package, placed above the component as a comment.
 */
export function composedComponentCode(componentName: string, svg: SVGSVGElement, usage: readonly string[]) {
  const viewBox = svg.getAttribute("viewBox") ?? "0 0 20 20";
  const [, , width, height] = viewBox.split(/\s+/).map(Number);
  const body = Array.from(svg.children)
    .map((child) => serializeElement(child, 6))
    .join("\n");

  return `import * as React from "react";

${usage.map((line) => `// ${line}`.trimEnd()).join("\n")}

export function ${componentName}({
  width = ${width || 20},
  height = ${height || 20},
  fill = "currentColor",
  ...props
}: React.SVGProps<SVGSVGElement>) {
  // One id per instance, so two of these on a page do not share a mask.
  const maskId = React.useId();

  return (
    <svg
      width={width}
      height={height}
      viewBox="${viewBox}"
      fill={fill}
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
${body}
    </svg>
  );
}
`;
}
