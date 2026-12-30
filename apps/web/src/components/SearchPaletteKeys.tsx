"use client";

import { memo } from "react";
import { domAnimation, LazyMotion, m, useReducedMotion } from "motion/react";

/** Keycap metrics; KEY and the glyph's type mirror the "/" keycap in HeroSearch, so keep them in sync. */
const KEY = 24;
const ESC_WIDTH = 32;

const GLYPH_SHOWN = { opacity: 1, filter: "blur(0px)" };
const GLYPH_HIDDEN = { opacity: 0, filter: "blur(4px)" };

/**
 * End of the hero-anchored search palette's input. It starts as the hero bar's "/" keycap, in the
 * same spot, and while the palette is open the keycap widens and its label blurs over to "Esc".
 * Closing plays it back so the bar underneath gets its "/" again.
 */
export const SearchPaletteKeys = memo(function SearchPaletteKeys({ open }: { open: boolean }) {
  const reduceMotion = useReducedMotion();

  // Closing has to finish inside the palette's 120ms collapse, so it is a short tween, not a spring.
  const blockTransition = reduceMotion
    ? { duration: 0 }
    : open
      ? { type: "spring" as const, stiffness: 520, damping: 32, mass: 0.8 }
      : { duration: 0.12, ease: "easeOut" as const };
  const glyphTransition = reduceMotion
    ? { duration: 0 }
    : { duration: open ? 0.14 : 0.12, ease: "easeOut" as const };
  const escTransition = reduceMotion
    ? { duration: 0 }
    : open
      ? { duration: 0.18, delay: 0.07, ease: "easeOut" as const }
      : { duration: 0.07, ease: "easeOut" as const };

  return (
    <LazyMotion features={domAnimation}>
      <span className="relative block h-6 select-none" style={{ width: ESC_WIDTH }}>
        <m.span
          aria-hidden
          className="absolute inset-y-0 right-0 rounded-sm bg-white/10"
          initial={{ width: KEY }}
          animate={{ width: open ? ESC_WIDTH : KEY }}
          transition={blockTransition}
        />
        <m.span
          aria-hidden
          className="absolute inset-y-0 right-0 flex items-center justify-center font-sans text-xs font-medium text-zinc-400"
          style={{ width: KEY }}
          initial={GLYPH_SHOWN}
          animate={open ? GLYPH_HIDDEN : GLYPH_SHOWN}
          transition={glyphTransition}
        >
          /
        </m.span>
        <m.kbd
          className="absolute inset-y-0 right-0 flex items-center justify-center font-sans text-[11px] font-medium text-zinc-400"
          style={{ width: ESC_WIDTH }}
          initial={GLYPH_HIDDEN}
          animate={open ? GLYPH_SHOWN : GLYPH_HIDDEN}
          transition={escTransition}
        >
          Esc
        </m.kbd>
      </span>
    </LazyMotion>
  );
});
