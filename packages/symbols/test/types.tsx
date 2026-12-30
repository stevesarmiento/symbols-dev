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
import { Icon0Circle as LocalizedIcon0Circle } from "symbols-react/localized/0.circle";
import { IconTextBubble as LocalizedIconTextBubble } from "symbols-react/localized/text.bubble";
import { localize } from "symbols-react/localize";
import { Icon, loadIcon, type ContainerSymbolName, type DynamicIconProps, type SymbolName } from "symbols-react/dynamic";
import { categories, symbols, type SymbolMetadata } from "symbols-react/metadata";
import { search } from "symbols-react/search";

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
    <IconFolder size={24} />
    <IconFolder size="1.5em" badge={IconPlus} />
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

const locale: string = "ar-EG";

export const localized = (
  <>
    <LocalizedIconTextBubble dir="rtl" />
    <LocalizedIconTextBubble locale={locale} className="size-4" slash ref={ref} />
    <LocalizedIcon0Circle locale="hi" badge={IconPlus} size={24} />
    {/* @ts-expect-error this symbol has no right-to-left drawing, so it takes no direction */}
    <LocalizedIcon0Circle dir="rtl" />
    {/* @ts-expect-error icons from the package root are not localized */}
    <IconFolder locale="ar" />
  </>
);

const variants: readonly ("ar" | "hi")[] = LocalizedIcon0Circle.locales;
const CustomLocalized = localize(IconFolder, { rtl: IconBell });
export const customUsage = (
  <>
    {variants.length}
    <CustomLocalized dir="rtl" contains={IconPlus} />
  </>
);

const anyName: SymbolName = symbols[0].name;
const containerName: ContainerSymbolName = "circle";

export const byName = (
  <>
    <Icon name="folder.badge.plus" />
    <Icon name="folder" badge="plus" badgePosition="top-right" slash className="size-4" ref={ref} />
    <Icon name="bell" badge />
    <Icon name="circle" contains="heart" fallback={null} />
    <Icon name={containerName} contains="heart" badge="plus" />
    <Icon name={anyName} width={16} />
    <Icon name="heart" size={20} />
    <Icon name="iphone" />
    {search("heart", { limit: 5, category: "health" }).map((symbol) => (
      <Icon key={symbol.name} name={symbol.name} />
    ))}
    {/* @ts-expect-error not a symbol name */}
    <Icon name="folder.badge.pluss" />
    {/* @ts-expect-error a heart has no opening */}
    <Icon name="heart" contains="plus" />
    {/* @ts-expect-error restricted symbols take no slash */}
    <Icon name="iphone" slash />
    {/* @ts-expect-error restricted symbols cannot be a badge */}
    <Icon name="folder" badge="iphone" />
    {/* @ts-expect-error restricted symbols cannot be contents */}
    <Icon name="circle" contains="iphone" />
    {/* @ts-expect-error a name is required */}
    <Icon />
  </>
);

export const loaded: Promise<IconComponent> = loadIcon("heart");
export const dynamicProps: DynamicIconProps = { name: "circle", contains: "heart" };
// @ts-expect-error not a symbol name
loadIcon("nope");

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
