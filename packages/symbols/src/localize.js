import * as React from "react";

// Languages written right to left, for when only a locale is given.
const RIGHT_TO_LEFT = /^(ar|ckb|dv|fa|he|ks|ps|sd|ug|ur|yi)$/;

/**
 * Creates an icon that swaps to a variant drawn for a language or for right-to-left text.
 *
 * @param Base The icon to show when no variant applies.
 * @param variants Icons keyed by language code, plus `rtl` for right-to-left.
 */
export function localize(Base, variants) {
  const Icon = React.forwardRef(function ({ locale, dir, ...props }, ref) {
    const language = locale ? String(locale).toLowerCase().split(/[-_]/)[0] : "";
    const rightToLeft = dir ? dir === "rtl" : RIGHT_TO_LEFT.test(language);
    // A drawing made for the language wins over the mirrored one.
    const Variant = variants[language] || (rightToLeft && variants.rtl) || Base;
    return React.createElement(Variant, { ...props, ref });
  });

  Icon.displayName = Base.displayName;
  Icon.locales = Object.keys(variants);
  return Icon;
}
