---
"symbols-react": major
---

Rebuild the package around one renderer and one set of sources.

- Icons are generated from SVG sources by `scripts/build.mjs`. Each icon is a single `createIcon(...)` call, which roughly halves the size of an icon in a bundle and takes the package from 29 MB to 16 MB.
- Icons default to `currentColor` and size themselves in em, so they follow the colour and font size of the surrounding text. Explicit `width`, `height`, `fill`, `className` and `style` still apply.
- All artwork is regenerated in one weight at full opacity. Previously most icons were drawn at 85% opacity and about 1,400 were in a heavier weight.
- Adds 80 symbols and exports the 10 custom icons that shipped without an export.
- Symbols that SF Symbols has renamed keep their old export, marked `@deprecated`. So do the root exports for one language or direction, such as `Icon0CircleAr`: use `symbols-react/localized`, or `symbols-react/icons/0.circle.ar` for that one drawing. Deprecated exports will be removed in 3.0.
- `size` draws an icon in a square box, fitted and centred, so icons of different shapes line up.
- React 18 or later is required.
- Setting `stroke` no longer adds a stroke width, caps and joins.
- Composition: `badge`, `slash` and `contains` props combine symbols into one icon, with types that allow only combinations that can be drawn.
- Direction and language: `symbols-react/localized/<symbol.name>` gives the 574 symbols with right-to-left or script variants a `locale` prop, and a `dir` prop where a mirrored drawing exists.
- Icons by name: `<Icon name="folder.badge.plus" />` from `symbols-react/dynamic` loads artwork on demand, with `name`, `badge` and `contains` typed as symbol names.
- Search: `search("settings")` from `symbols-react/search` finds symbols by name or meaning, and `npx symbols-react find` does the same from the command line. `symbols-react/llms.txt` is a guide for coding agents.
- New entry points: `symbols-react/icons/<symbol.name>` for a single icon, `symbols-react/metadata` for names, categories and usage notices, and `symbols-react/create-icon` for making your own.
- The package is ESM with an `exports` map and loads in Node without a bundler. Icons are hidden from screen readers unless labelled.

Every name exported by 1.4.0 is still exported.
