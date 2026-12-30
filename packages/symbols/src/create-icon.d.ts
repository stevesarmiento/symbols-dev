import type { ComposableIcon, ContainerIcon, IconOpening, IconPath } from "./types.js";

/**
 * Creates an icon component in the same format as the built-in ones.
 *
 * Artwork is drawn at 20 units per em: a 20-unit-tall icon is as tall as the font size.
 *
 * @param name Dotted symbol name, such as `"folder.badge.plus"`.
 * @param width Width of the artwork in symbol units.
 * @param height Height of the artwork in symbol units.
 * @param body One path, or a list of paths, drawn inside `0 0 width height`.
 * @param opening For a container, where another symbol fits inside it.
 */
export declare function createIcon(name: string, width: number, height: number, body: IconPath | readonly IconPath[]): ComposableIcon;
export declare function createIcon(name: string, width: number, height: number, body: IconPath | readonly IconPath[], opening: IconOpening): ContainerIcon;
