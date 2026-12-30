"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";

import { playCopySheen } from "@/lib/copy-sheen";

const COPIED_MS = 1500;

/**
 * The frame around a code sample: the panel and its copy button. The code
 * itself arrives already highlighted (see `Code`), so nothing here depends on
 * the language.
 */
export function CodeBlock({ children }: { children: ReactNode }) {
  const preRef = useRef<HTMLPreElement>(null);
  const resetRef = useRef<number | undefined>(undefined);
  const [copied, setCopied] = useState(false);

  useEffect(() => () => window.clearTimeout(resetRef.current), []);

  const onCopy = useCallback(async () => {
    const pre = preRef.current;
    if (!pre) return;
    try {
      await navigator.clipboard.writeText(pre.textContent ?? "");
    } catch {
      return;
    }
    playCopySheen(pre);
    setCopied(true);
    window.clearTimeout(resetRef.current);
    resetRef.current = window.setTimeout(() => setCopied(false), COPIED_MS);
  }, []);

  return (
    <div className="code-block">
      <pre ref={preRef}>{children}</pre>
      <button
        type="button"
        className="code-block-copy"
        aria-label={copied ? "Copied" : "Copy code"}
        data-copied={copied ? "" : undefined}
        onClick={onCopy}
      >
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <g className="code-block-copy-idle">
            <rect x="5.5" y="5.5" width="8" height="8" rx="2" />
            <path d="M10.5 5.5v-1a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h1" />
          </g>
          <path className="code-block-copy-done" d="M3.5 8.5l3 3 6-7" />
        </svg>
      </button>
    </div>
  );
}
