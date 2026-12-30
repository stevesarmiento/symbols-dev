import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  IconBell,
  IconCircle,
  IconCloud,
  IconFolder,
  IconHeartFill,
  IconPlus,
  IconShield,
  IconSquare,
  IconStarFill,
  IconWifi,
  IconCheckmark,
  IconMicrophone,
} from "symbols-react";
import { Icon0Circle } from "symbols-react/localized/0.circle";
import { IconTextBubble } from "symbols-react/localized/text.bubble";
import { symbols } from "symbols-react/metadata";

import { SYMBOL_COUNT_LABEL } from "@/lib/symbols";

const LOCALIZED_COUNT = symbols.filter((symbol) => symbol.locales).length;

export const metadata: Metadata = {
  title: "Docs · Symbols",
  description: "How to use symbols-react: importing, composing, loading by name and finding symbols.",
};

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 border-t border-white/5 py-10">
      <h2 className="mb-4 font-diatype-bold text-lg text-white">
        <a href={`#${id}`} className="hover:text-blue-300">
          {title}
        </a>
      </h2>
      <div className="space-y-4 text-sm leading-relaxed text-white/60">{children}</div>
    </section>
  );
}

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 font-berkeley-mono text-xs leading-relaxed text-white/80">
      <code>{children.trim()}</code>
    </pre>
  );
}

function Mono({ children }: { children: ReactNode }) {
  return <code className="rounded bg-white/5 px-1 py-0.5 font-berkeley-mono text-[0.85em] text-white/80">{children}</code>;
}

function Examples({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{children}</div>;
}

function Example({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="flex flex-col items-center gap-3 rounded-2xl border border-white/5 px-2 py-5">
      <div className="flex h-10 items-center text-[2rem] text-white">{children}</div>
      <figcaption className="text-center font-berkeley-mono text-[11px] text-white/40">{label}</figcaption>
    </figure>
  );
}

export default function DocsPage() {
  return (
    <div className="relative mx-auto w-full max-w-2xl px-4 pb-24 pt-10">
      <h1 className="font-diatype-bold text-2xl text-white">Docs</h1>
      <p className="mt-2 max-w-prose text-sm leading-relaxed text-white/60">
        <Mono>symbols-react</Mono> is {SYMBOL_COUNT_LABEL} icons for React. Each one is a single{" "}
        <Mono>{"<svg>"}</Mono> that follows the colour and size of the text around it, and they combine with props.
      </p>

      <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-x-4 gap-y-1 font-berkeley-mono text-xs text-white/40">
        {[
          ["install", "Install"],
          ["compose", "Compose"],
          ["by-name", "By name"],
          ["direction", "Direction"],
          ["find", "Find a symbol"],
          ["agents", "Agents"],
        ].map(([id, label]) => (
          <a key={id} href={`#${id}`} className="hover:text-white">
            {label}
          </a>
        ))}
      </nav>

      <div className="mt-8">
        <Section id="install" title="Install and use">
          <Code>{`npm i symbols-react`}</Code>
          <Code>{`
import { IconFolderBadgePlus } from "symbols-react";

<IconFolderBadgePlus />                           // 1em tall, currentColor
<IconFolderBadgePlus className="size-5 text-blue-500" />
<IconFolderBadgePlus width={24} fill="#ff3b30" aria-label="New folder" />
`}</Code>
          <p>
            Icons take every SVG prop and a ref. They are hidden from screen readers unless you label them. Find
            names in the <Link href="/dashboard" className="text-blue-300 hover:text-blue-400">dashboard</Link>:
            the export name is the symbol name with each part capitalised, so <Mono>folder.badge.plus</Mono> is{" "}
            <Mono>IconFolderBadgePlus</Mono>.
          </p>
        </Section>

        <Section id="compose" title="Compose">
          <p>
            Three props combine symbols into one icon. The result is still one <Mono>{"<svg>"}</Mono> in one colour.
            Every icon page in the <Link href="/dashboard" className="text-blue-300 hover:text-blue-400">dashboard</Link>{" "}
            lets you try a combination and copy the code.
          </p>
          <Examples>
            <Example label="badge={IconPlus}">
              <IconFolder badge={IconPlus} />
            </Example>
            <Example label="badge">
              <IconBell badge badgePosition="top-right" />
            </Example>
            <Example label="slash">
              <IconWifi slash />
            </Example>
            <Example label="contains={IconHeartFill}">
              <IconCircle contains={IconHeartFill} />
            </Example>
            <Example label="shield + checkmark">
              <IconShield contains={IconCheckmark} />
            </Example>
            <Example label="square + star">
              <IconSquare contains={IconStarFill} />
            </Example>
            <Example label="badge + slash">
              <IconCloud badge={IconPlus} slash />
            </Example>
            <Example label="top-left">
              <IconMicrophone badge={IconPlus} badgePosition="top-left" />
            </Example>
          </Examples>
          <Code>{`
import { IconFolder, IconBell, IconWifi, IconCircle, IconPlus, IconHeartFill } from "symbols-react";

<IconFolder badge={IconPlus} />                    // a symbol in a badge, bottom-right
<IconBell badge badgePosition="top-right" />       // a plain dot
<IconWifi slash />                                 // struck through
<IconCircle contains={IconHeartFill} />            // a symbol inside a container
`}</Code>
          <p>
            The types allow only what can be drawn. <Mono>contains</Mono> exists on symbols with an opening, such as{" "}
            <Mono>circle</Mono>, <Mono>square</Mono>, <Mono>shield</Mono> and <Mono>folder</Mono>. Symbols that Apple
            asks to be shown unmodified, such as <Mono>iphone</Mono>, take no composition and cannot be used in one.
            Composition needs React 18 or newer.
          </p>
        </Section>

        <Section id="by-name" title="Icons by name">
          <p>
            When the name is data, <Mono>Icon</Mono> renders a symbol from a string and loads its artwork on demand.{" "}
            <Mono>name</Mono>, <Mono>badge</Mono> and <Mono>contains</Mono> are typed as symbol names, so a typo is a
            type error.
          </p>
          <Code>{`
import { Icon } from "symbols-react/dynamic";

<Icon name="folder.badge.plus" />
<Icon name="folder" badge="plus" slash />
<Icon name="circle" contains="heart" />
`}</Code>
          <p>
            Import an icon directly when you know which one you need: that ships only its own path. This site uses{" "}
            <Mono>Icon</Mono> for the dashboard, where the names come from search.
          </p>
        </Section>

        <Section id="direction" title="Direction and language">
          <p>
            {LOCALIZED_COUNT} symbols have another drawing for right-to-left text or for a script. Import those from{" "}
            <Mono>symbols-react/localized</Mono> and say which language the icon is in.
          </p>
          <Examples>
            <Example label="text.bubble">
              <IconTextBubble />
            </Example>
            <Example label='dir="rtl"'>
              <IconTextBubble dir="rtl" />
            </Example>
            <Example label='0.circle, locale="ar"'>
              <Icon0Circle locale="ar" />
            </Example>
            <Example label='0.circle, locale="hi"'>
              <Icon0Circle locale="hi" />
            </Example>
          </Examples>
          <Code>{`
import { IconTextBubble } from "symbols-react/localized/text.bubble";
import { Icon0Circle } from "symbols-react/localized/0.circle";

<IconTextBubble dir="rtl" />   // mirrored
<Icon0Circle locale="ar" />    // the Arabic numeral
<Icon0Circle locale={locale} />
`}</Code>
        </Section>

        <Section id="find" title="Find a symbol">
          <p>
            Search understands what symbols are for, not only what they are called. It runs this site&apos;s search
            box and is part of the package.
          </p>
          <Code>{`
import { search } from "symbols-react/search";

search("settings")[0].name;   // "gear"
search("delete")[0].name;     // "trash"
search("sign out")[0].name;   // "rectangle.portrait.and.arrow.right"
`}</Code>
          <Code>{`
npx symbols-react find "user add"
npx symbols-react info folder.badge.plus
`}</Code>
          <p>
            <Mono>symbols-react/metadata</Mono> lists every symbol with its categories, the release that introduced
            it, what it can combine with, and any restriction on its use.
          </p>
        </Section>

        <Section id="agents" title="For coding agents">
          <p>
            The package ships <Mono>llms.txt</Mono>, a short guide to the API and its rules, at{" "}
            <Mono>node_modules/symbols-react/dist/llms.txt</Mono>. The one instruction that matters most: look a name
            up with <Mono>npx symbols-react find</Mono> instead of guessing it.
          </p>
        </Section>
      </div>
    </div>
  );
}
