// PROTOTYPE — throwaway. Renders the TanStack Markdown tree of one block of a reply of the chat home
// layout prototype (wayfinder ticket #1535), after the `CHAT_MARKDOWN_COMPONENTS` of
// `ChatMarkdown.tsx`, `MarkdownDetails.tsx`, and the chat markdown rules of `index.css` of t3code.
// Delete this file with the other layout-prototype files.

import { Checkbox } from "@cogwork/ui/components/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiAlertLine,
  RiArrowRightSLine,
  RiFeedbackLine,
  RiInformationLine,
  RiLightbulbLine,
  RiSpam2Line,
  RiStarLine,
} from "@remixicon/react";
import type {
  BlockNode,
  CalloutNode,
  CodeBlockNode,
  ComponentNode,
  FootnoteItemNode,
  FootnotesNode,
  HeadingNode,
  InlineNode,
  LinkNode,
  ListItemNode,
  ListNode,
  TableNode,
} from "@tanstack/markdown";
import type { ReactNode } from "react";

import { safeHref } from "../features/thread/safe-href";
import { ExternalLink, FileChip, SkillChip, ThreadChip } from "./layout-prototype-markdown-chips";
import { MarkdownCodeBlock, MarkdownFenceBlock } from "./layout-prototype-markdown-code";
import { InlineMath, MathBlock } from "./layout-prototype-markdown-math";
import { MarkdownImage } from "./layout-prototype-markdown-media";
import { MermaidCodeBlock } from "./layout-prototype-markdown-mermaid";
import {
  fenceTitleOf,
  imageSourcePrefix,
  inlineMathMark,
  inlineText,
  parseMarkdownBlock,
  prepareMarkdown,
  skillSegments,
  tableTextOf,
  threadHrefPrefix,
  workspacePathOf,
} from "./layout-prototype-markdown-parse";
import { MarkdownTable } from "./layout-prototype-markdown-table";

const linkClassName =
  "text-info-foreground no-underline hover:bg-[radial-gradient(circle,currentcolor_0.75px,transparent_1px)] hover:bg-size-[4px_2px] hover:bg-position-[left_bottom] hover:bg-repeat-x";

const footnoteLinkClassName =
  "inline-flex min-w-4 items-center justify-center rounded-sm text-[0.6875rem] font-semibold text-info-foreground no-underline";

// Closing curly quotes and guillemets, as German writes „…“ and »…«.
const leadingPunctuation = /^[.,:;!?…)\]}"'‘’“”‹›«»、。，．：；！？）］｝〕〉》」』】〙〗〛｠〞〟｡｣､]+/;

/**
 * A browser may wrap after an inline chip even before punctuation, so the punctuation that
 * follows a chip, a link, or inline code is glued to it, as `markdownChipPunctuation.ts` does.
 */
function glued(key: string, chip: ReactNode, punctuation: string) {
  return (
    <span key={key} className="has-[[data-slot=context-chip-label]]:whitespace-nowrap">
      {chip}
      {punctuation}
    </span>
  );
}

function renderText(value: string, key: string) {
  const segments = skillSegments(value);
  const rendered: ReactNode[] = [];
  for (const [index, segment] of segments.entries()) {
    if (segment.kind === "skill") {
      rendered.push(<SkillChip key={`${key}:${index}`} name={segment.name} />);
      continue;
    }
    const punctuation =
      segments[index - 1]?.kind === "skill" ? leadingPunctuation.exec(segment.value)?.[0] : undefined;
    if (punctuation === undefined) {
      rendered.push(segment.value);
      continue;
    }
    rendered.push(glued(`${key}:${index}:glue`, rendered.pop(), punctuation));
    rendered.push(segment.value.slice(punctuation.length));
  }
  return rendered;
}

/** A file chip is a button, so inside a link the path stays code. */
function renderInlineCode(value: string, key: string, options: { inLink: boolean }) {
  if (value.startsWith(inlineMathMark)) return <InlineMath key={key} tex={value.slice(1)} />;
  const path = options.inLink ? undefined : workspacePathOf(value);
  if (path) return <FileChip key={key} path={path} />;
  return (
    <code
      key={key}
      className="rounded-[0.25rem] border border-transparent bg-foreground/10 [box-decoration-break:clone] px-[0.35em] py-[0.1em] font-mono text-[0.85em]"
    >
      {value}
    </code>
  );
}

function renderLink(node: LinkNode, key: string) {
  const label = inlineText(node.children);
  if (node.href.startsWith(threadHrefPrefix)) {
    return <ThreadChip key={key} id={node.href.slice(threadHrefPrefix.length)} label={label} />;
  }
  const children = renderInlines(node.children, { inLink: true });
  if (/^https?:\/\//i.test(node.href)) {
    const plain = node.children.every((child) => child.type === "text");
    return (
      <ExternalLink key={key} href={node.href} label={label} text={plain ? label : undefined}>
        {children}
      </ExternalLink>
    );
  }
  const href = safeHref(node.href);
  if (!href) return <span key={key}>{children}</span>;
  return (
    <a key={key} href={href} className={linkClassName}>
      {children}
    </a>
  );
}

const imageSource = (src: string) =>
  src.startsWith(imageSourcePrefix) ? decodeURIComponent(src.slice(imageSourcePrefix.length)) : src;

function renderInline(node: InlineNode, key: string, options: { inLink: boolean }): ReactNode {
  switch (node.type) {
    case "text":
      return options.inLink ? node.value : renderText(node.value, key);
    case "inlineCode":
      return renderInlineCode(node.value, key, options);
    case "strong":
      return (
        <strong key={key} className="font-bold">
          {renderInlines(node.children, options)}
        </strong>
      );
    case "emphasis":
      return <em key={key}>{renderInlines(node.children, options)}</em>;
    case "strike":
      return <del key={key}>{renderInlines(node.children, options)}</del>;
    case "footnoteReference":
      return (
        <sup key={key}>
          <a
            id={`fnref-${node.id}`}
            href={`#fn-${node.id}`}
            aria-describedby="footnote-label"
            data-footnote-ref=""
            className={footnoteLinkClassName}
          >
            {node.number}
          </a>
        </sup>
      );
    case "link":
      return renderLink(node, key);
    case "image":
      return <MarkdownImage key={key} src={imageSource(node.src)} alt={node.alt} />;
    case "break":
      return <br key={key} />;
    case "inlineHtml":
      return node.value;
  }
}

const chipBefore = (node: InlineNode | undefined) => node?.type === "link" || node?.type === "inlineCode";

function renderInlines(nodes: ReadonlyArray<InlineNode>, options = { inLink: false }) {
  const rendered: ReactNode[] = [];
  for (const [index, node] of nodes.entries()) {
    const key = `i:${index}`;
    const punctuation =
      node.type === "text" && chipBefore(nodes[index - 1])
        ? leadingPunctuation.exec(node.value)?.[0]
        : undefined;
    if (punctuation === undefined || node.type !== "text") {
      rendered.push(renderInline(node, key, options));
      continue;
    }
    rendered.push(glued(`${key}:glue`, rendered.pop(), punctuation));
    rendered.push(renderInline({ type: "text", value: node.value.slice(punctuation.length) }, key, options));
  }
  return rendered;
}

function MarkdownHeading({ node }: { node: HeadingNode }) {
  const Tag = `h${node.depth}` as const;
  return (
    <Tag
      className={cn(
        "mt-5 mb-2 leading-[1.3] font-semibold",
        node.depth === 1 && "text-xl",
        node.depth === 2 && "text-lg",
        node.depth === 3 && "text-base",
        node.depth > 3 && "text-sm",
        node.depth === 6 && "text-muted-foreground",
      )}
    >
      {renderInlines(node.children)}
    </Tag>
  );
}

function renderListItemContent(item: ListItemNode, loose: boolean) {
  const [first, ...rest] = item.children;
  if (!loose && first?.type === "paragraph") {
    return [...renderInlines(first.children), ...rest.map(renderBlock)];
  }
  return item.children.map(renderBlock);
}

function TaskListItem({ item, loose }: { item: ListItemNode; loose: boolean }) {
  return (
    <li className="-ms-5 flex list-none gap-[0.5em] [&+li]:mt-1">
      <Checkbox aria-label="Toggle task" defaultChecked={item.checked} className="mt-[0.2em]" />
      <span className="min-w-0">{renderListItemContent(item, loose)}</span>
    </li>
  );
}

function renderListItem(item: ListItemNode, index: number, loose: boolean) {
  if (item.checked !== undefined) return <TaskListItem key={index} item={item} loose={loose} />;
  return (
    <li key={index} className="[&+li]:mt-1">
      {renderListItemContent(item, loose)}
    </li>
  );
}

/** Outside markers paint past the padding box, so a list with multi-digit markers gets a wider gutter. */
function orderedListGutter(node: ListNode) {
  const start = node.start ?? 1;
  const width = Math.max(String(start).length, String(start + node.items.length - 1).length);
  return width <= 1 ? undefined : { paddingInlineStart: `${width + 2}ch` };
}

function MarkdownList({ node }: { node: ListNode }) {
  const loose = node.loose === true;
  const items = node.items.map((item, index) => renderListItem(item, index, loose));
  if (node.ordered) {
    return (
      <ol
        start={node.start}
        style={orderedListGutter(node)}
        className="my-[0.65rem] list-decimal ps-5 marker:tabular-nums [&_ol]:list-[lower-alpha] [&_ol_ol]:list-[lower-roman]"
      >
        {items}
      </ol>
    );
  }
  return (
    <ul className="my-[0.65rem] list-disc ps-5 [&_ul]:list-[circle] [&_ul_ul]:list-[square]">{items}</ul>
  );
}

const cellAlign = (align: TableNode["align"][number]) => (align ? { textAlign: align } : undefined);

const tableCellClassName =
  "max-w-96 px-3 py-[0.45rem] text-start align-top [text-wrap:pretty] first:ps-0 last:pe-0";

function renderTableRow(node: TableNode, row: TableNode["rows"][number], rowIndex: number) {
  return (
    <tr key={rowIndex}>
      {row.map((cell, index) => (
        <td
          key={index}
          style={cellAlign(node.align[index])}
          className={cn(tableCellClassName, "border-b border-border/60")}
        >
          {renderInlines(cell.children)}
        </td>
      ))}
    </tr>
  );
}

function MarkdownTableBlock({ node }: { node: TableNode }) {
  return (
    <MarkdownTable text={tableTextOf(node)}>
      <thead>
        <tr>
          {node.header.map((cell, index) => (
            <th
              key={index}
              style={cellAlign(node.align[index])}
              className={cn(tableCellClassName, "border-b border-border/60 py-[0.55rem] font-semibold")}
            >
              {renderInlines(cell.children)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{node.rows.map((row, rowIndex) => renderTableRow(node, row, rowIndex))}</tbody>
    </MarkdownTable>
  );
}

const calloutIcons = {
  insight: RiStarLine,
  note: RiInformationLine,
  tip: RiLightbulbLine,
  important: RiFeedbackLine,
  warning: RiAlertLine,
  caution: RiSpam2Line,
} as const;

const calloutLabels = {
  insight: "Insight",
  note: "Note",
  tip: "Tip",
  important: "Important",
  warning: "Warning",
  caution: "Caution",
} as const;

type CalloutKind = keyof typeof calloutLabels;

const isCalloutKind = (kind: string): kind is CalloutKind => Object.hasOwn(calloutLabels, kind);

/** C8: a GitHub alert, `> [!NOTE]` and its four siblings, and Claude's `★ Insight` block. */
function MarkdownCallout({ node }: { node: CalloutNode }) {
  const kind = node.kind;
  if (!isCalloutKind(kind)) return <MarkdownBlockquote>{node.children.map(renderBlock)}</MarkdownBlockquote>;
  const Icon = calloutIcons[kind];
  return (
    <div
      role="note"
      data-markdown-alert={kind}
      className={cn(
        "my-1 border-s-2 ps-3",
        kind === "insight" && "border-info",
        kind === "note" && "border-info/70",
        kind === "tip" && "border-success/70",
        kind === "important" && "border-primary/50",
        kind === "warning" && "border-warning/70",
        kind === "caution" && "border-destructive/70",
      )}
    >
      <p
        className={cn(
          "my-[0.65rem] flex items-center gap-1.5 font-medium",
          kind === "insight" && "text-info",
          kind === "note" && "text-info-foreground",
          kind === "tip" && "text-success-foreground",
          kind === "important" && "text-foreground",
          kind === "warning" && "text-warning-foreground",
          kind === "caution" && "text-destructive",
        )}
      >
        <Icon aria-hidden className="size-3.5 shrink-0" />
        {calloutLabels[kind]}
      </p>
      {node.children.map(renderBlock)}
    </div>
  );
}

function MarkdownBlockquote({ children }: { children: ReactNode }) {
  return (
    <blockquote className="my-[0.65rem] border-s-2 border-foreground/35 ps-[0.8rem]">{children}</blockquote>
  );
}

/** C14: a `<details>` block; the chevron turns when it opens. Fallback summary "Details". */
function MarkdownDetails({ node }: { node: ComponentNode }) {
  return (
    <Collapsible
      defaultOpen={node.attributes.open === "true"}
      className="my-2 border-y border-border/60"
      data-markdown-details=""
    >
      <CollapsibleTrigger className="flex w-full cursor-pointer items-center gap-2 py-2 text-start text-sm font-medium text-foreground data-panel-open:[&_svg]:rotate-90">
        <RiArrowRightSLine
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground transition-transform"
        />
        <span>{node.attributes.summary || "Details"}</span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="ps-6 pb-3 [&>:first-child]:mt-0 [&>:last-child]:mb-0">
          {node.children.map(renderBlock)}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function FootnoteBackLink({ item }: { item: FootnoteItemNode }) {
  return (
    <>
      {" "}
      <a
        href={`#fnref-${item.id}`}
        aria-label={`Back to reference ${item.number}`}
        data-footnote-backref=""
        className={footnoteLinkClassName}
      >
        ↩
      </a>
    </>
  );
}

function renderFootnoteChild(item: FootnoteItemNode, child: BlockNode, index: number) {
  if (index !== item.children.length - 1 || child.type !== "paragraph") return renderBlock(child, index);
  return (
    <p key={index}>
      {renderInlines(child.children)}
      <FootnoteBackLink item={item} />
    </p>
  );
}

function MarkdownFootnotes({ node }: { node: FootnotesNode }) {
  return (
    <section data-footnotes="" className="mt-5 border-t border-border pt-3 text-xs text-muted-foreground">
      <h2 id="footnote-label" className="sr-only">
        Footnotes
      </h2>
      <ol className="m-0 list-decimal ps-5">
        {node.items.map((item) => (
          <li key={item.id} id={`fn-${item.id}`} className="[&+li]:mt-[0.35rem]">
            {item.children.map((child, index) => renderFootnoteChild(item, child, index))}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** A markdown fence's rendered view; it reads as its own small reply. */
function RenderedMarkdownFence({ code }: { code: string }) {
  return (
    <div className="mt-1 border-t border-border/70 bg-background px-3 py-3 text-sm leading-relaxed [&>:first-child]:mt-0 [&>:last-child]:mb-0">
      <MarkdownBlock text={prepareMarkdown(code)} streaming={false} />
    </div>
  );
}

function MarkdownCode({ node }: { node: CodeBlockNode }) {
  const language = node.lang ?? "text";
  const title = node.title ?? fenceTitleOf(node.meta);
  if (language === "mermaid") return <MermaidCodeBlock code={node.value} />;
  if (/^(?:markdown|md)$/i.test(language)) {
    return (
      <MarkdownFenceBlock code={node.value} language={language} title={title}>
        <RenderedMarkdownFence code={node.value} />
      </MarkdownFenceBlock>
    );
  }
  return <MarkdownCodeBlock code={node.value} language={language} title={title} />;
}

function MarkdownComponent({ node }: { node: ComponentNode }) {
  if (node.name === "math") return <MathBlock tex={node.attributes.tex ?? ""} />;
  if (node.name === "details") return <MarkdownDetails node={node} />;
  return <div>{node.children.map(renderBlock)}</div>;
}

function renderBlock(node: BlockNode, index: number): ReactNode {
  switch (node.type) {
    case "heading":
      return <MarkdownHeading key={index} node={node} />;
    case "paragraph":
      return (
        <p key={index} className="my-[0.65rem]">
          {renderInlines(node.children)}
        </p>
      );
    case "code":
      return <MarkdownCode key={index} node={node} />;
    case "list":
      return <MarkdownList key={index} node={node} />;
    case "blockquote":
      return <MarkdownBlockquote key={index}>{node.children.map(renderBlock)}</MarkdownBlockquote>;
    case "table":
      return <MarkdownTableBlock key={index} node={node} />;
    case "footnotes":
      return <MarkdownFootnotes key={index} node={node} />;
    case "thematicBreak":
      return <hr key={index} className="my-4 border-border" />;
    case "html":
      return (
        <p key={index} className="my-[0.65rem]">
          {node.value}
        </p>
      );
    case "callout":
      return <MarkdownCallout key={index} node={node} />;
    case "component":
      return <MarkdownComponent key={index} node={node} />;
  }
}

/** C1: one streamed block. The React Compiler keeps a finished block's parse and elements. */
export function MarkdownBlock({ text, streaming }: { text: string; streaming: boolean }) {
  return <>{parseMarkdownBlock(text, streaming).children.map(renderBlock)}</>;
}
