// Type-checked by `bun run test`. Never executed.
import * as React from "react";
import {
  IconBell,
  IconCircle,
  IconCircleFill,
  IconFolder,
  IconHeart,
  IconIphone,
  IconPlus,
  IconSharedWithYouCircleSlash,
  type ComposableIcon,
  type ContainerIcon,
  type IconComponent,
  type IconProps,
} from "symbols-react";
import { createIcon } from "symbols-react/create-icon";
import { IconFolderBadgePlus } from "symbols-react/icons/folder.badge.plus";
import { categories, symbols, type SymbolMetadata } from "symbols-react/metadata";

import * as everything from "symbols-react";

// Apps list this module's exports to show every icon, so it exports icons and nothing else.
type NotAnIcon = Exclude<keyof typeof everything, `Icon${string}`>;
export const onlyIcons: [NotAnIcon] extends [never] ? true : false = true;

const ref = React.createRef<SVGSVGElement>();

export const usage = (
  <>
    <IconFolder />
    <IconFolder ref={ref} width={24} height="1.5em" className="text-red-500" fill="red" aria-label="Folder" />
    <IconFolderBadgePlus stroke="currentColor" strokeWidth={1} onClick={() => {}} />
    <IconSharedWithYouCircleSlash />
  </>
);

export const composition = (
  <>
    <IconFolder badge={IconPlus} />
    <IconFolder badge={IconPlus} badgePosition="top-left" slash />
    <IconFolder badge />
    <IconBell slash={false} className="size-4" />
    <IconCircle contains={IconHeart} badge={IconPlus} />
    <IconCircleFill contains={IconCircle} />
    <IconFolder contains={IconHeart} />
  </>
);

export const notComposable = (
  <>
    {/* @ts-expect-error a heart has no opening to put anything in */}
    <IconHeart contains={IconFolder} />
    {/* @ts-expect-error symbols with a usage restriction are shown as drawn */}
    <IconIphone slash />
    {/* @ts-expect-error ...and can't become a badge */}
    <IconFolder badge={IconIphone} />
    {/* @ts-expect-error ...or go inside a container */}
    <IconCircle contains={IconIphone} />
    {/* @ts-expect-error badge positions are the four corners */}
    <IconFolder badge={IconPlus} badgePosition="middle" />
  </>
);

const props: IconProps = { width: 16, style: { color: "red" } };
// Every icon can be passed around as a plain component.
const component: IconComponent = IconFolder;
const restricted: IconComponent = IconIphone;
const composable: ComposableIcon = IconCircle;
const container: ContainerIcon = IconFolder;
const custom: ComposableIcon = createIcon("my.icon", 20, 20, ["M0 0H20V20H0Z", { d: "M5 5H15V15H5Z", fillRule: "evenodd" }]);
const customContainer: ContainerIcon = createIcon("my.box", 20, 20, "M0 0H20V20H0ZM2 2V18H18V2Z", [10, 10, 8, 8, 1]);
// @ts-expect-error a restricted icon is not composable
const wrong: ComposableIcon = IconIphone;
const first: SymbolMetadata = symbols[0];
const names: string[] = [first.name, first.component, ...categories];

// @ts-expect-error icons that don't exist don't type-check
import { IconDoesNotExist } from "symbols-react";
// @ts-expect-error neither do unknown props
export const invalid = <IconFolder notAProp />;

export { component, composable, container, custom, customContainer, names, props, restricted, wrong, IconDoesNotExist };
