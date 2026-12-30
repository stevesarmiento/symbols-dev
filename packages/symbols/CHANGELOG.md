# symbols-react

## 2.0.0-beta.0

### Major Changes

- [#8](https://github.com/stevesarmiento/symbols-dev/pull/8) [`9774ebd`](https://github.com/stevesarmiento/symbols-dev/commit/9774ebd3ec10daa5ea70c34ff420775defd32acf) Thanks [@stevesarmiento](https://github.com/stevesarmiento)! - Rebuild the package around one renderer and one set of sources.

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

## 1.4.0

### Minor Changes

- [#5](https://github.com/stevesarmiento/symbols-dev/pull/5) [`1ccc688`](https://github.com/stevesarmiento/symbols-dev/commit/1ccc6884f0eea633081b7ef39e5a16ab5f343d72) Thanks [@stevesarmiento](https://github.com/stevesarmiento)! - Add 3,144 new icons, and export 314 icon components that already shipped in `src/icons` but were missing from the package entrypoint and typings.

## 1.3.0

### Minor Changes

- [#3](https://github.com/stevesarmiento/symbols-dev/pull/3) [`ba4c91f`](https://github.com/stevesarmiento/symbols-dev/commit/ba4c91fdbd69a16833f17c0dec6c1204f2c87987) Thanks [@stevesarmiento](https://github.com/stevesarmiento)! - Fix icon component typings to accept standard SVG props.
