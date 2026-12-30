// Type-checked by `bun run test`. Never executed.
import * as React from "react";
import { IconFolder, IconSharedWithYouCircleSlash, type IconComponent, type IconProps } from "symbols-react";
import { createIcon } from "symbols-react/create-icon";
import { IconFolderBadgePlus } from "symbols-react/icons/folder.badge.plus";
import { categories, symbols, type SymbolMetadata } from "symbols-react/metadata";

const ref = React.createRef<SVGSVGElement>();

export const usage = (
  <>
    <IconFolder />
    <IconFolder ref={ref} width={24} height="1.5em" className="text-red-500" fill="red" aria-label="Folder" />
    <IconFolderBadgePlus stroke="currentColor" strokeWidth={1} onClick={() => {}} />
    <IconSharedWithYouCircleSlash />
  </>
);

const props: IconProps = { width: 16, style: { color: "red" } };
const component: IconComponent = IconFolder;
const custom: IconComponent = createIcon("my.icon", 20, 20, ["M0 0H20V20H0Z", { d: "M5 5H15V15H5Z", fillRule: "evenodd" }]);
const first: SymbolMetadata = symbols[0];
const names: string[] = [first.name, first.component, ...categories];

// @ts-expect-error icons that don't exist don't type-check
import { IconDoesNotExist } from "symbols-react";
// @ts-expect-error neither do unknown props
export const invalid = <IconFolder notAProp />;

export { component, custom, names, props, IconDoesNotExist };
