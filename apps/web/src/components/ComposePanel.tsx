"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { SymbolIcon } from "@/components/SymbolIcon";
import { SymbolPicker } from "@/components/SymbolPicker";
import { Switch } from "@/components/ui/switch";
import { BADGE_POSITIONS, isComposed, type Composition } from "@/lib/composition";
import { BROWSABLE, getSymbol, type SymbolMetadata, type SymbolName } from "@/lib/symbols";
import { cn } from "@/lib/utils";

const BADGE_SUGGESTIONS: readonly SymbolName[] = [
  "plus", "minus", "checkmark", "xmark", "exclamationmark", "questionmark", "arrow.up", "arrow.down",
  "heart.fill", "star.fill", "bolt.fill", "lock.fill", "clock", "bell.fill", "person.fill", "gearshape.fill",
];

const CONTENT_SUGGESTIONS: readonly SymbolName[] = [
  "plus", "minus", "checkmark", "xmark", "heart.fill", "star.fill", "bolt.fill", "person.fill",
  "arrow.up", "arrow.right", "play.fill", "pause.fill", "lock.fill", "bell.fill", "house.fill", "magnifyingglass",
];

// Containers to place a symbol inside of with one click, most familiar first. The rest are in the picker.
const QUICK_CONTAINER_NAMES: readonly SymbolName[] = ["circle", "square", "app", "shield", "seal"];
const QUICK_CONTAINERS = QUICK_CONTAINER_NAMES.map(getSymbol).filter(
  (symbol): symbol is SymbolMetadata => !!symbol?.container,
);
// Every container, the quick ones first, then by name with each outline ahead of its filled twin.
const ALL_CONTAINERS: readonly SymbolMetadata[] = [
  ...QUICK_CONTAINERS,
  ...BROWSABLE.filter((symbol) => symbol.container && !symbol.notice && !QUICK_CONTAINERS.includes(symbol)),
];

const POSITION_DOT: Record<(typeof BADGE_POSITIONS)[number], string> = {
  "top-left": "left-0.5 top-0.5",
  "top-right": "right-0.5 top-0.5",
  "bottom-left": "bottom-0.5 left-0.5",
  "bottom-right": "bottom-0.5 right-0.5",
};

function isQuickContainer(name: SymbolName) {
  return QUICK_CONTAINER_NAMES.includes(name);
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-3 border-t border-white/5 px-3 first:border-t-0">
      <span className="shrink-0 whitespace-nowrap font-berkeley-mono text-xs text-white/40">{label}</span>
      <div className="flex min-w-0 items-center gap-1.5">{children}</div>
    </div>
  );
}

interface ComposePanelProps {
  symbol: SymbolMetadata;
  composition: Composition;
  onChange: (composition: Composition) => void;
}

export function ComposePanel({ symbol, composition, onChange }: ComposePanelProps) {
  const renamedTo = getSymbol(symbol.aliasOf);

  return (
    <div className="mt-6 w-[314px] max-w-full">
      {renamedTo ? (
        <p className="mb-3 font-berkeley-mono text-xs text-white/40">
          Renamed to{" "}
          <Link href={`/icon/${renamedTo.component}`} className="text-blue-300 hover:text-blue-400">
            {renamedTo.name}
          </Link>
          . This name still works.
        </p>
      ) : null}

      {symbol.notice ? (
        <p className="rounded-2xl border border-white/5 p-3 font-berkeley-mono text-xs text-pretty text-white/40">
          {symbol.notice} It is shown as drawn, so it takes no badge or slash.
        </p>
      ) : (
        <div className="rounded-2xl border border-white/5 bg-zinc-950/60">
          <Row label="Badge">
            {/* Always present, so choosing a badge does not move the rows around. */}
            <div
              role="radiogroup"
              aria-label="Badge corner"
              className={cn("flex gap-0.5 transition-opacity", !composition.badge && "opacity-30")}
            >
                {BADGE_POSITIONS.map((position) => {
                  const selected = !!composition.badge && (composition.badgePosition ?? "bottom-right") === position;
                  return (
                    <button
                      key={position}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={position.replace("-", " ")}
                      title={position}
                      disabled={!composition.badge}
                      onClick={() => onChange({ ...composition, badgePosition: position })}
                      className={cn(
                        "relative size-5 rounded-[5px] border transition-colors disabled:pointer-events-none",
                        selected ? "border-white/60 text-white" : "border-white/10 text-white/30 hover:border-white/30",
                      )}
                    >
                      <span className={cn("absolute size-1.5 rounded-full bg-current", POSITION_DOT[position])} />
                    </button>
                  );
                })}
            </div>
            <SymbolPicker
              label="Badge"
              value={composition.badge}
              onChange={(badge) => onChange({ ...composition, badge })}
              suggestions={BADGE_SUGGESTIONS}
              allowDot
            />
          </Row>

          <Row label="Slash">
            <Switch
              aria-label="Slash"
              checked={!!composition.slash}
              onCheckedChange={(slash) => onChange({ ...composition, slash })}
            />
          </Row>

          {symbol.container ? (
            <Row label="Contains">
              <SymbolPicker
                label="Contents"
                value={composition.contains}
                onChange={(contains) => onChange({ ...composition, contains: contains === true ? undefined : contains })}
                suggestions={CONTENT_SUGGESTIONS}
              />
            </Row>
          ) : (
            <Row label="Place inside">
              {/* The symbol stays this page's: its container is chosen here, switched or taken away again. */}
              <div className="flex gap-0.5">
                {QUICK_CONTAINERS.map((container) => {
                  const selected = composition.inside === container.name;
                  return (
                    <button
                      key={container.name}
                      type="button"
                      aria-pressed={selected}
                      title={selected ? `Take ${symbol.name} out of ${container.name}` : `${symbol.name} inside ${container.name}`}
                      aria-label={`${symbol.name} inside ${container.name}`}
                      onClick={() => onChange({ ...composition, inside: selected ? undefined : container.name })}
                      className={cn(
                        "flex size-6 items-center justify-center rounded-md transition-colors hover:bg-white/10",
                        selected && "bg-white/10",
                      )}
                    >
                      <SymbolIcon
                        name={container.name}
                        className={cn("size-4", selected ? "fill-white" : "fill-white/60")}
                      />
                    </button>
                  );
                })}
              </div>
              <SymbolPicker
                label="More containers"
                value={composition.inside}
                // A quick container already shows as pressed beside it.
                valueShownElsewhere={!!composition.inside && isQuickContainer(composition.inside)}
                onChange={(inside) => onChange({ ...composition, inside: inside === true ? undefined : inside })}
                suggestions={QUICK_CONTAINER_NAMES}
                options={ALL_CONTAINERS}
                compact
              />
            </Row>
          )}

          <Row label="">
            <button
              type="button"
              onClick={() => onChange({})}
              disabled={!isComposed(composition)}
              className="font-berkeley-mono text-xs text-white/40 transition-colors hover:text-white disabled:pointer-events-none disabled:opacity-30"
            >
              Reset
            </button>
          </Row>
        </div>
      )}
    </div>
  );
}
