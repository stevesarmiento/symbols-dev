"use client";

import { useMemo, useState } from "react";
import { search } from "symbols-react/search";

import { SymbolIcon } from "@/components/SymbolIcon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { isComposable } from "@/lib/composition";
import { getSymbol, type SymbolMetadata, type SymbolName } from "@/lib/symbols";
import { cn } from "@/lib/utils";

interface SymbolPickerProps {
  /** What the picker chooses, for its accessible name: "Badge" or "Contents". */
  label: string;
  value: SymbolName | true | undefined;
  onChange: (value: SymbolName | true | undefined) => void;
  /** Offered before the person searches. */
  suggestions: readonly SymbolName[];
  /** Offers a plain dot, which a badge can be. */
  allowDot?: boolean;
}

const RESULT_LIMIT = 48;

export function SymbolPicker({ label, value, onChange, suggestions, allowDot = false }: SymbolPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const found: readonly (SymbolMetadata | undefined)[] = query.trim()
      ? search(query, { limit: RESULT_LIMIT * 2 })
      : suggestions.map(getSymbol);
    // Symbols that must be shown as drawn cannot be a badge or go inside a container.
    return found.filter(isComposable).slice(0, RESULT_LIMIT);
  }, [query, suggestions]);

  function choose(next: SymbolName | true | undefined) {
    onChange(next);
    setOpen(false);
    setQuery("");
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${label}: ${value === true ? "dot" : (value ?? "none")}`}
          className="flex h-7 min-w-0 max-w-[11rem] items-center gap-2 rounded-lg bg-white/5 px-2 font-berkeley-mono text-xs text-white/70 transition-colors duration-150 hover:bg-white/10 hover:text-white active:scale-[0.98]"
        >
          {value === true ? (
            <span className="size-2 shrink-0 rounded-full bg-white" />
          ) : value ? (
            <SymbolIcon name={value} className="size-3.5 shrink-0 fill-white" />
          ) : null}
          <span className="truncate">{value === true ? "dot" : (value ?? "None")}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 border-zinc-800 bg-zinc-950 p-2 text-white">
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search symbols…"
          aria-label={`Search symbols for ${label.toLowerCase()}`}
          className="h-8 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2 font-berkeley-mono text-xs text-white outline-none placeholder:text-white/30 focus:border-zinc-700"
        />
        <div className="mt-2 flex gap-1">
          <button
            type="button"
            onClick={() => choose(undefined)}
            className={cn(
              "h-7 rounded-lg px-2 font-berkeley-mono text-xs transition-colors hover:bg-white/10",
              value === undefined ? "bg-white/10 text-white" : "text-white/50",
            )}
          >
            None
          </button>
          {allowDot ? (
            <button
              type="button"
              onClick={() => choose(true)}
              className={cn(
                "flex h-7 items-center gap-1.5 rounded-lg px-2 font-berkeley-mono text-xs transition-colors hover:bg-white/10",
                value === true ? "bg-white/10 text-white" : "text-white/50",
              )}
            >
              <span className="size-1.5 rounded-full bg-current" />
              Dot
            </button>
          ) : null}
        </div>
        {results.length > 0 ? (
          <div className="mt-2 grid max-h-56 grid-cols-8 gap-0.5 overflow-y-auto">
            {results.map((symbol) => (
              <button
                key={symbol.name}
                type="button"
                title={symbol.name}
                aria-label={symbol.name}
                onClick={() => choose(symbol.name)}
                className={cn(
                  "flex aspect-square items-center justify-center rounded-md transition-colors hover:bg-white/10",
                  value === symbol.name && "bg-white/10",
                )}
              >
                <SymbolIcon name={symbol.name} className="size-4 fill-white/80" />
              </button>
            ))}
          </div>
        ) : (
          <p className="p-4 text-center font-berkeley-mono text-xs text-white/40">No symbol matches.</p>
        )}
      </PopoverContent>
    </Popover>
  );
}
