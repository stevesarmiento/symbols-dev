import React from "react";
import Link from "next/link";
import { loadIcon } from "symbols-react/dynamic";
import { search } from "symbols-react/search";
import { IconWorkbench } from "@/components/IconWorkbench";
import { displayName, resolveSymbol } from "@/lib/symbols";

interface IconComponentProps {
  className?: string;
  width?: number | string;
  height?: number | string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number | string;
  strokeLinecap?: string;
  strokeLinejoin?: string;
}

function toNumberLike(value: unknown) {
  if (typeof value === "number") return value;
  if (typeof value !== "string") return null;
  if (!/^\d+(\.\d+)?$/.test(value)) return null;
  return Number(value);
}

function serializeJsxAttributeValue(value: unknown) {
  if (value === true) return "";
  if (typeof value === "number") return `{${value}}`;
  if (typeof value === "string") {
    if (value.includes("\n") || value.includes("\r") || value.includes('"')) {
      return `{${JSON.stringify(value)}}`;
    }
    return `"${value}"`;
  }
  return null;
}

function serializeSvgElementToJsx(
  element: React.ReactElement,
  indentSize: number,
): string {
  if (typeof element.type !== "string") return "";

  const indent = " ".repeat(indentSize);
  const tagName = element.type;
  const props = element.props as Record<string, unknown>;

  const attributes: string[] = [];
  for (const [name, value] of Object.entries(props)) {
    if (
      name === "children" ||
      name === "ref" ||
      name === "key" ||
      name === "dangerouslySetInnerHTML"
    )
      continue;
    if (value === undefined || value === null || value === false) continue;

    const serialized = serializeJsxAttributeValue(value);
    if (serialized === null) continue;
    if (serialized === "") {
      attributes.push(name);
      continue;
    }
    attributes.push(`${name}=${serialized}`);
  }

  const attributesString = attributes.length ? ` ${attributes.join(" ")}` : "";

  const children = props.children as React.ReactNode;
  if (children === undefined || children === null || children === false)
    return `${indent}<${tagName}${attributesString} />`;

  const childString = serializeSvgNodeToJsx(children, indentSize + 2);
  if (!childString) return `${indent}<${tagName}${attributesString} />`;

  return `${indent}<${tagName}${attributesString}>\n${childString}\n${indent}</${tagName}>`;
}

function serializeSvgNodeToJsx(node: React.ReactNode, indentSize: number): string {
  if (node === undefined || node === null || node === false || node === true)
    return "";

  if (typeof node === "string" || typeof node === "number") {
    return `${" ".repeat(indentSize)}${node}`;
  }

  if (Array.isArray(node)) {
    return node
      .map((child) => serializeSvgNodeToJsx(child, indentSize))
      .filter(Boolean)
      .join("\n");
  }

  if (React.isValidElement(node)) {
    return serializeSvgElementToJsx(node, indentSize);
  }

  return "";
}

function renderIconToSvgElement(
  IconComponent: React.ComponentType<IconComponentProps>,
) {
  const maybeForwardRefRender = (IconComponent as unknown as { render?: Function })
    .render;

  const svgElement =
    typeof maybeForwardRefRender === "function"
      ? maybeForwardRefRender({ fill: "currentColor", stroke: "none" }, null)
      : null;

  if (!React.isValidElement(svgElement)) return null;
  if (typeof svgElement.type !== "string" || svgElement.type !== "svg")
    return null;

  return svgElement;
}

function buildReactComponentSnippet(iconName: string, svgElement: React.ReactElement) {
  const props = svgElement.props as Record<string, unknown>;
  const viewBox =
    typeof props.viewBox === "string" && props.viewBox ? props.viewBox : "0 0 24 24";

  // Icons size themselves in em by default, so take pixel defaults from the viewBox.
  const [, , viewBoxWidth, viewBoxHeight] = viewBox.split(/\s+/).map(Number);
  const defaultWidth = toNumberLike(props.width) ?? (viewBoxWidth || 24);
  const defaultHeight = toNumberLike(props.height) ?? (viewBoxHeight || 24);
  const stroke = typeof props.stroke === "string" ? props.stroke : "none";
  const strokeWidth = props.strokeWidth ?? 2;
  const strokeLinecap =
    typeof props.strokeLinecap === "string" ? props.strokeLinecap : "round";
  const strokeLinejoin =
    typeof props.strokeLinejoin === "string" ? props.strokeLinejoin : "round";

  const childrenJsx =
    serializeSvgNodeToJsx(props.children as React.ReactNode, 6) || "";

  return `import * as React from "react";

export interface ${iconName}Props extends React.SVGProps<SVGSVGElement> {
  width?: number | string;
  height?: number | string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number | string;
  strokeLinecap?: string;
  strokeLinejoin?: string;
}

export function ${iconName}({
  className,
  width = ${defaultWidth},
  height = ${defaultHeight},
  fill = "currentColor",
  stroke = "${stroke}",
  strokeWidth = ${typeof strokeWidth === "number" ? strokeWidth : JSON.stringify(strokeWidth)},
  strokeLinecap = "${strokeLinecap}",
  strokeLinejoin = "${strokeLinejoin}",
  ...props
}: ${iconName}Props) {
  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox="${viewBox}"
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap={strokeLinecap}
      strokeLinejoin={strokeLinejoin}
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
${childrenJsx || "      "}
    </svg>
  );
}
`;
}

type SearchParams = Record<string, string | string[] | undefined>;

interface IconDetailPageProps {
  params:
    | {
        iconName?: string;
      }
    | Promise<{
        iconName?: string;
      }>;
  searchParams?: SearchParams | Promise<SearchParams>;
}

function toQueryString(searchParams: SearchParams | undefined) {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(searchParams ?? {})) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first !== undefined) query.set(name, first);
  }
  return query.toString();
}

export default async function IconDetailPage({ params, searchParams }: IconDetailPageProps) {
  const resolvedParams = await Promise.resolve(params);
  const initialQuery = toQueryString(await Promise.resolve(searchParams));
  const iconParam = resolvedParams?.iconName;
  const symbol = resolveSymbol(iconParam);

  if (!symbol) {
    const searchValue = typeof iconParam === "string" ? decodeURIComponent(iconParam).trim() : "";
    const suggestions = searchValue ? search(searchValue, { limit: 12 }) : [];

    return (
      <div className="flex flex-col items-center justify-center min-h-dvh bg-zinc-900/50 text-foreground p-8">
        <h1 className="text-2xl font-semibold mb-4">Icon Not Found</h1>
        <p className="text-white/60 text-sm text-center max-w-md">
          We couldn&apos;t find a symbol for{" "}
          <span className="font-mono text-white/90">
            &quot;{typeof iconParam === "string" ? iconParam : ""}&quot;
          </span>
          . Use an export name like{" "}
          <span className="font-mono text-white/90">IconPaperclip</span> or a slug
          like{" "}
          <span className="font-mono text-white/90">paperclip-fill</span>.
        </p>

        <div className="mt-6 flex items-center gap-3">
          <Link
            href="/"
            className="rounded-lg bg-white/10 px-3 py-2 text-sm text-white hover:bg-white/15 transition-colors"
          >
            Back to search
          </Link>
          {searchValue ? (
            <Link
              href={`/dashboard?search=${encodeURIComponent(searchValue)}`}
              className="rounded-lg bg-white/10 px-3 py-2 text-sm text-white hover:bg-white/15 transition-colors"
            >
              Search &quot;{searchValue}&quot;
            </Link>
          ) : null}
        </div>

        {suggestions.length ? (
          <div className="mt-8 w-full max-w-lg">
            <p className="text-xs text-white/40 font-mono mb-3">
              Suggestions
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((suggestion) => (
                <Link
                  key={suggestion.name}
                  href={`/icon/${suggestion.component}`}
                  className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/80 hover:bg-white/10 hover:text-white transition-colors"
                >
                  {displayName(suggestion)}
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  const iconName = symbol.component;
  // Only this icon's artwork is loaded, on the server.
  const IconComponent = (await loadIcon(symbol.name)) as React.ComponentType<IconComponentProps>;
  const svgElement = renderIconToSvgElement(IconComponent);
  const componentCode = svgElement
    ? buildReactComponentSnippet(iconName, svgElement)
    : `import { ${iconName} } from \"symbols-react\";\n\nexport function Example() {\n  return <${iconName} width={24} height={24} fill=\"currentColor\" />;\n}\n`;

  return (
    <div className="">
      <div className="h-full flex items-center justify-center">
        {/* Keyed, so arriving at another composition of the same icon starts from that one. */}
        <IconWorkbench
          key={`${symbol.name}?${initialQuery}`}
          symbol={symbol}
          componentCode={componentCode}
          initialQuery={initialQuery}
        />
      </div>
    </div>
  );
}