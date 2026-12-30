import type { ComponentProps } from "react";
import { Icon, type DynamicIconProps } from "symbols-react/dynamic";

import type { Composition } from "@/lib/composition";
import type { SymbolName } from "@/lib/symbols";

interface SymbolIconProps extends Omit<ComponentProps<"svg">, "name" | "ref"> {
  name: SymbolName;
  /** Badge, slash and contents chosen at runtime, so already checked against the metadata. */
  composition?: Composition;
}

/** An icon by symbol name, for names and compositions that are only known at runtime. */
export function SymbolIcon({ name, composition, ...props }: SymbolIconProps) {
  const composed = {
    ...props,
    // Placed inside a container, the container is what is drawn and the symbol is its contents.
    name: composition?.inside ?? name,
    badge: composition?.badge,
    badgePosition: composition?.badge ? composition.badgePosition : undefined,
    slash: composition?.slash || undefined,
    contains: composition?.inside ? name : composition?.contains,
  };
  // The checks the types would make were made on the data: see sanitizeComposition.
  return <Icon {...(composed as DynamicIconProps)} />;
}
