/**
 * Syntax highlighting for the docs code blocks. Runs on the server only: the
 * page ships coloured spans, not a highlighter.
 *
 * The palette and scope rules are the ones the tokens docs use. Plain
 * identifiers and punctuation stay in the ink colour; only meaningful token
 * classes are tinted.
 */
import { createHighlighterCore, type HighlighterCore, type ThemeRegistrationRaw } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";

export type CodeLanguage = "tsx" | "shell";

/** A run of text in one colour; no colour means the block's ink. */
export interface CodeToken {
  content: string;
  color?: string;
}

const INK = "#e4e4e7";

const PALETTE = {
  keyword: "#ff6e81",
  string: "#c989fe",
  property: "#8f9fff",
  func: "#ff8b5d",
  operator: "#c0909c",
  comment: "#92998f",
  variable: "#ff71d6",
} as const;

const THEME_NAME = "symbols-dark";

const THEME: ThemeRegistrationRaw = {
  name: THEME_NAME,
  type: "dark",
  colors: {
    "editor.foreground": INK,
    "editor.background": "#00000000",
  },
  settings: [
    { settings: { foreground: INK, background: "#00000000" } },
    {
      scope: ["comment", "punctuation.definition.comment", "string.comment"],
      settings: { foreground: PALETTE.comment },
    },
    {
      scope: [
        "keyword",
        "keyword.control",
        "storage",
        "storage.type",
        "storage.modifier",
        "constant.language",
        "variable.language",
      ],
      settings: { foreground: PALETTE.keyword },
    },
    {
      scope: ["keyword.operator", "punctuation.separator.key-value", "constant.other.option"],
      settings: { foreground: PALETTE.operator },
    },
    {
      scope: [
        "string",
        "string.quoted",
        "string.template",
        "punctuation.definition.string",
        "constant.numeric",
        "constant.character",
      ],
      settings: { foreground: PALETTE.string },
    },
    {
      scope: [
        "variable.other.property",
        "variable.other.object.property",
        "support.type.property-name",
        "meta.object-literal.key",
        "entity.name.tag",
        "entity.other.attribute-name",
        "entity.name.type",
        "support.type",
        "support.class",
        "entity.name.class",
      ],
      settings: { foreground: PALETTE.property },
    },
    {
      scope: [
        "entity.name.function",
        "support.function",
        "meta.function-call entity.name.function",
        "entity.name.command",
        "support.function.builtin",
      ],
      settings: { foreground: PALETTE.func },
    },
    {
      scope: [
        "variable.other.normal",
        "variable.other.special",
        "variable.other.positional",
        "punctuation.definition.variable",
        "variable.parameter",
      ],
      settings: { foreground: PALETTE.variable },
    },
  ],
};

const GRAMMARS: Record<CodeLanguage, string> = {
  tsx: "tsx",
  shell: "shellscript",
};

let highlighter: Promise<HighlighterCore> | undefined;

function getHighlighter(): Promise<HighlighterCore> {
  highlighter ??= createHighlighterCore({
    themes: [THEME],
    langs: [import("shiki/langs/tsx.mjs"), import("shiki/langs/shellscript.mjs")],
    engine: createJavaScriptRegexEngine(),
  });
  return highlighter;
}

/** Split code into lines of coloured runs. */
export async function highlightCode(code: string, language: CodeLanguage): Promise<CodeToken[][]> {
  const { tokens } = (await getHighlighter()).codeToTokens(code, {
    lang: GRAMMARS[language],
    theme: THEME_NAME,
  });

  return tokens.map((line) => {
    const runs: CodeToken[] = [];
    for (const token of line) {
      const color = token.color && token.color.toLowerCase() !== INK ? token.color.toLowerCase() : undefined;
      const previous = runs[runs.length - 1];
      // Neighbouring runs in the same colour become one span.
      if (previous && previous.color === color) previous.content += token.content;
      else runs.push({ content: token.content, color });
    }
    return runs;
  });
}
