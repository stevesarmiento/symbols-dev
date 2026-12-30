# Symbols

S̶F̶ Symbols for the web: 9,900 icons as React components.

## Installation

```shell
npm install symbols-react
```

## Usage

```tsx
import { IconFolder, IconHeartFill } from "symbols-react";

function MyApp() {
  return (
    <p>
      <IconFolder /> Documents <IconHeartFill className="text-red-500" />
    </p>
  );
}
```

Icons take the colour of the text around them and scale with its font size. Set either yourself with props, `className` or `style`:

```tsx
<IconFolder className="size-6 text-blue-500" />
<IconFolder width={24} height={24} fill="tomato" />
<IconFolder size={24} />
```

By default each icon keeps its own shape and its size relative to the others: a folder is wider than a heart. `size` draws the icon in a square box instead, fitted and centred, so a row of different icons lines up. A number is in pixels, and `width` or `height` win over it.

The package needs React 18 or later. Every icon accepts the props of an `<svg>` element and forwards its ref. Icons are hidden from screen readers unless you pass `aria-label`, `aria-labelledby` or `role`.

### Composition

Combine symbols with props. The result is one icon: it takes the same props, colour and size as any other.

```tsx
import { IconBell, IconCircleFill, IconFolder, IconHeartFill, IconPlus } from "symbols-react";

<IconFolder badge={IconPlus} />                          // a plus badge
<IconFolder badge={IconPlus} badgePosition="top-right" />
<IconFolder badge />                                     // a plain dot
<IconBell slash />
<IconFolder contains={IconHeartFill} />                  // a heart inside the folder
<IconCircleFill contains={IconHeartFill} />              // a heart cut out of a filled circle
```

- **`badge`** puts a symbol in a corner, cut out of a filled circle. A `.circle` symbol such as `IconPlusCircle` is used as drawn, and `true` gives a dot. `badgePosition` picks the corner and defaults to `"bottom-right"`.
- **`slash`** draws a line through the icon.
- **`contains`** places a symbol inside a container. A filled container has its contents cut out of it. Small symbols read better filled, so prefer the `Fill` variant of what goes inside.

The types say what combines with what. `contains` exists only on the 66 icons with a measured opening, such as circles, squares, shields, folders and speech bubbles (`container: true` in the metadata). The 900 symbols that Apple restricts to referring to its own products, like `IconIphone`, are shown as drawn: they take no composition props and can't be used as a badge or placed in a container.

### Direction and language

574 symbols have other drawings for right-to-left text or for a script: a mirrored speech bubble, an Arabic numeral, a Devanagari letter. Import those from `symbols-react/localized/<symbol.name>` and tell the icon which language it is in.

```jsx
import { IconTextBubble } from "symbols-react/localized/text.bubble";
import { Icon0Circle } from "symbols-react/localized/0.circle";
import { IconCharacter } from "symbols-react/localized/character";

<IconTextBubble dir="rtl" />      // text.bubble.rtl
<IconTextBubble locale="ar-EG" /> // also mirrored: Arabic reads right to left
<Icon0Circle locale="hi" />       // 0.circle.hi
<IconCharacter locale={locale} /> // character.ja, character.ko, … or the Latin drawing
```

`locale` takes any language tag and only its language is used. `dir` is accepted only by icons that have a mirrored drawing, and wins over the direction the language implies. Without a matching drawing the icon is the same as the one from the package root, and every other prop, composition included, works as usual.

Only the drawings an icon has are loaded with it. `Icon.locales` lists them, and so does `locales` in the metadata. To pair your own icons, use `localize(Base, { rtl: Mirrored, ar: Arabic })` from `symbols-react/localize`.

### Importing one icon

Each icon also has its own entry point, named after the symbol. This skips the package index, which helps dev servers that load it whole.

```tsx
import { IconFolderBadgePlus } from "symbols-react/icons/folder.badge.plus";
```

### Icons by name

When the name is data, such as a value from a CMS or a setting, use `Icon` from `symbols-react/dynamic`. The artwork is loaded when the icon first renders, and `name` is typed as the union of every symbol name.

```tsx
import { Icon } from "symbols-react/dynamic";

<Icon name="folder.badge.plus" />
<Icon name="folder" badge="plus" slash />
<Icon name="circle" contains="heart" />
```

Composition takes names here, with the same rules: only containers accept `contains`, and restricted symbols accept none of it. Until the artwork arrives the icon renders an empty `<svg>` of the same size, or the `fallback` you pass. An icon whose artwork has already loaded draws at once, and a server waits for the artwork so the markup it sends is the finished icon.

`Icon` is a client component. In a React Server Component, `const Heart = await loadIcon("heart")` gives you the component itself and sends nothing to the browser but the icon.

Icons load in groups of 32 neighbouring names, so asking for one brings its neighbours along: about 10 KB gzipped a group. That keeps a bundler to a few hundred chunks instead of thousands, and a list of related icons usually comes from one or two of them. For an icon you know while writing the code, import it: that ships only its own path.

### Finding a symbol

`search` finds symbols by name or by meaning, best match first.

```ts
import { search } from "symbols-react/search";

search("settings")[0].name;          // "gear"
search("delete")[0].name;            // "trash"
search("sign out")[0].name;          // "rectangle.portrait.and.arrow.right"
search("rain", { category: "weather", limit: 10 });
```

The same search is on the command line, which is also how an agent should look a name up instead of guessing one:

```sh
npx symbols-react find "user add"
npx symbols-react info folder.badge.plus
```

`symbols-react/llms.txt` is a short guide to the package written for coding agents.

### Metadata

`symbols-react/metadata` lists every symbol with its name, component, categories, the SF Symbols release that introduced it, and any usage restriction attached to it.

```ts
import { symbols, categories } from "symbols-react/metadata";

symbols.find((symbol) => symbol.name === "folder.badge.plus");
// { name: "folder.badge.plus", component: "IconFolderBadgePlus", categories: ["objectsandtools"], features: ["multicolor"], since: "2019" }
```

### Your own icons

`createIcon` makes a component that behaves like the built-in ones, composition included. Artwork is drawn at 20 units per em.

```tsx
import { createIcon } from "symbols-react/create-icon";

export const IconSquare = createIcon("my.square", 20, 20, "M0 0H20V20H0Z");
```

## Upgrading from 1.x

Imports from `symbols-react` work as before, and every icon 1.x exported is still there. What changed is how icons look by default:

- **Colour.** Icons use `currentColor`. In 1.x they were black unless you set `fill`.
- **Size.** Icons size themselves in em, so they follow `font-size`. In 1.x they had a fixed pixel size. Anything with both dimensions or a CSS size is unaffected.
- **One dimension.** With only `width` or only `height` set, the other now follows the icon's proportions. In 1.x it stayed at the icon's natural pixel size, so `width={24}` alone now gives a larger icon.
- **Stroke.** Setting `stroke` no longer adds `strokeWidth={2}` and round caps and joins. Pass them yourself if you relied on them.
- **Screen readers.** Icons are `aria-hidden` unless you pass `aria-label`, `aria-labelledby` or `role`.
- **Artwork.** Every symbol is regenerated from one set of sources, in one weight, at full opacity. In 1.x most icons were drawn at 85% opacity, and about 1,400 were in a heavier weight than the rest.
- **Renamed symbols.** Names SF Symbols has since renamed still work and are marked `@deprecated` with their replacement.
- **Language variants.** Root exports for one language or direction, such as `Icon0CircleAr` and `IconTextBubbleRtl`, still work and are marked `@deprecated`. Use the icon from `symbols-react/localized/<symbol.name>` with `locale` or `dir`. When you need that one drawing, as a badge for example, import it from `symbols-react/icons/0.circle.ar`.
- **3.0.** Deprecated names will be removed: renamed symbols entirely, language variants from the package root.

And what can stop an app from building:

- **React 18.** React 16 and 17 are no longer supported.
- **Deep imports.** `symbols-react/src/icons/IconHeart` is gone. Import `symbols-react/icons/heart`, or from the package root.
- **ESM only.** The package no longer needs `transpilePackages` in Next.js.

## Development

Icons are generated from the SVGs in `svg/`: Apple's symbols in `svg/sf`, everything else in `svg/custom`. Each folder has a `manifest.csv` describing its files.

```shell
bun run build        # generate dist/ from svg/
bun run test         # load, render and type-check the build
bun run visual-diff  # rasterise every icon and compare it with its source SVG
```

`visual-diff --compose` compares composed icons with the variants SF Symbols draws by hand, and `scripts/measure-containers.mjs` measures the openings that `contains` uses into `svg/containers.json`.

To add an icon, put its SVG in `svg/custom`, add a row to `svg/custom/manifest.csv` and rebuild. File names are lowercase and dot-separated (`my.icon.svg` becomes `IconMyIcon`), and an SVG may contain only `<path>` elements in a viewBox starting at `0 0`.

## Contributing

Contributions are welcome. See the [issues](https://github.com/stevesarmiento/symbols-dev/issues) on GitHub.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file.
