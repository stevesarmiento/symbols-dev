import { Fragment } from "react";

import { CodeBlock } from "@/components/CodeBlock";
import { type CodeLanguage, highlightCode } from "@/lib/code-highlight";

/**
 * A highlighted, copyable code sample. A server component: the highlighting
 * happens while the page renders, and the browser receives plain spans.
 */
export async function Code({ children, language = "tsx" }: { children: string; language?: CodeLanguage }) {
  const lines = await highlightCode(children.trim(), language);

  return (
    <CodeBlock>
      <code>
        {lines.map((line, index) => (
          <Fragment key={index}>
            {index > 0 && "\n"}
            {line.map((token, tokenIndex) =>
              token.color ? (
                <span key={tokenIndex} style={{ color: token.color }}>
                  {token.content}
                </span>
              ) : (
                token.content
              ),
            )}
          </Fragment>
        ))}
      </code>
    </CodeBlock>
  );
}
