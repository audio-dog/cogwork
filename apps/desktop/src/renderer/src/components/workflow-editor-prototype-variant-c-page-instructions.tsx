// PROTOTYPE — throwaway. The part "Instructions" of the reading view of variant C of the Workflow
// editor: the body as simple Markdown, a chip for each Cogwork Tool, Skill and MCP server that it
// names, and the lines that the chat agent changed (wayfinder ticket #1536). Delete this file with
// the other workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@cogwork/ui/components/hover-card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { RiPencilLine } from "@remixicon/react";
import { Fragment, type ReactNode } from "react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import {
  type McpServer,
  mcpServerStateLabels,
  type Mention,
  type MentionKind,
  mentionNamed,
} from "./workflow-editor-prototype-data";
import { type InstructionBlock, instructionRows } from "./workflow-editor-prototype-variant-c-changes";
import { useVariantC, useWorkflowView } from "./workflow-editor-prototype-variant-c-context";
import { type DiffRow, type TextRun, wordRuns } from "./workflow-editor-prototype-variant-c-diff";
import {
  addedBlock,
  addedMark,
  PartHeading,
  removedBlock,
  removedMark,
} from "./workflow-editor-prototype-variant-c-marks";
import {
  InstructionsEditor,
  mentionIcons,
} from "./workflow-editor-prototype-variant-c-page-instructions-editor";

const mentionKindLabels: Readonly<Record<MentionKind, string>> = {
  tool: "Cogwork Tool",
  skill: "Skill",
  server: "MCP server",
};

function ServerDetails({ server }: { server: McpServer }) {
  return (
    <>
      <p className="flex items-center gap-1.5 text-sm">
        <span
          aria-hidden
          className={cn("size-1.5 rounded-full", server.state === "ready" ? "bg-success" : "bg-warning")}
        />
        {mcpServerStateLabels[server.state]}
      </p>
      <ul className="flex flex-wrap gap-1">
        {server.tools.map((tool) => (
          <li key={tool} className="rounded-sm bg-muted px-1.5 py-0.5 font-mono text-[0.6875rem]">
            {tool}
          </li>
        ))}
      </ul>
    </>
  );
}

/** A code span that names an entry of the mention catalog: the icon of its group, and a hover card. */
function MentionChip({ mention }: { mention: Mention }) {
  const { meta } = useWorkflowEditor();
  const Icon = mentionIcons[mention.kind];
  const server = meta.catalogs.servers.find(
    (candidate) => mention.kind === "server" && candidate.name === mention.name,
  );
  return (
    <HoverCard>
      <HoverCardTrigger
        delay={200}
        render={<button type="button" aria-label={`${mentionKindLabels[mention.kind]} ${mention.name}`} />}
        className="inline-flex cursor-default items-center gap-[0.3em] rounded-[0.3rem] bg-foreground/[0.07] px-[0.4em] py-[0.05em] align-baseline font-mono text-[0.85em] leading-[1.45] outline-none hover:bg-foreground/[0.12] focus-visible:ring-2 focus-visible:ring-ring/60"
      >
        <Icon aria-hidden className="size-[1.05em] shrink-0 text-muted-foreground" />
        {mention.name}
        {server !== undefined && server.state !== "ready" && (
          <span
            aria-label={mcpServerStateLabels[server.state]}
            className="size-1.5 rounded-full bg-warning"
          />
        )}
      </HoverCardTrigger>
      <HoverCardContent align="start" className="flex w-72 flex-col gap-2">
        <p className="flex items-baseline justify-between gap-3">
          <span className="font-mono text-sm font-medium">{mention.name}</span>
          <span className="text-xs text-muted-foreground">{mentionKindLabels[mention.kind]}</span>
        </p>
        {server === undefined ? (
          <p className="text-sm text-muted-foreground">{mention.description}</p>
        ) : (
          <ServerDetails server={server} />
        )}
      </HoverCardContent>
    </HoverCard>
  );
}

function CodeSpan({ name }: { name: string }) {
  const mention = mentionNamed(name);
  if (mention !== undefined) return <MentionChip mention={mention} />;
  return (
    <code className="rounded-[0.25rem] bg-foreground/[0.07] box-decoration-clone px-[0.35em] py-[0.1em] font-mono text-[0.85em]">
      {name}
    </code>
  );
}

const codeSpanSplit = /(`[^`\n]+`)/;

/** The text of a block: plain words, and code spans. */
function InlineText({ text }: { text: string }) {
  return text.split(codeSpanSplit).map((segment, index) =>
    // The parts of a split have no id: the place of a part is its name.
    index % 2 === 1 ? (
      <CodeSpan key={index} name={segment.slice(1, -1)} />
    ) : (
      <Fragment key={index}>{segment}</Fragment>
    ),
  );
}

/** A run of words of a block that the chat agent changed. The space after the words has no mark. */
function ChangedRun({ run }: { run: TextRun }) {
  if (run.kind === "same") return <InlineText text={run.text} />;
  const words = run.text.trimEnd();
  const space = run.text.slice(words.length);
  if (run.kind === "removed") {
    return (
      <>
        <del className={removedMark}>
          <InlineText text={words} />
        </del>
        {space}
      </>
    );
  }
  return (
    <>
      <ins className={addedMark}>
        <InlineText text={words} />
      </ins>
      {space}
    </>
  );
}

function Block({
  block,
  className,
  children,
}: {
  block: InstructionBlock;
  className?: string;
  children: ReactNode;
}) {
  if (block.kind === "heading") return <p className={cn("font-semibold", className)}>{children}</p>;
  if (block.kind === "paragraph") return <p className={className}>{children}</p>;
  return (
    <div className={cn("flex gap-2.5 ps-1", className)}>
      <span aria-hidden className="text-muted-foreground select-none">
        •
      </span>
      <p className="min-w-0 flex-1">{children}</p>
    </div>
  );
}

function InstructionRow({ row }: { row: DiffRow<InstructionBlock> }) {
  if (row.kind === "removed") {
    return (
      <Block block={row.before} className={removedBlock}>
        <InlineText text={row.before.text} />
      </Block>
    );
  }
  if (row.kind === "added") {
    return (
      <Block block={row.after} className={addedBlock}>
        <InlineText text={row.after.text} />
      </Block>
    );
  }
  if (row.kind === "same") {
    return (
      <Block block={row.after}>
        <InlineText text={row.after.text} />
      </Block>
    );
  }
  return (
    <Block block={row.after}>
      {wordRuns(row.before.text, row.after.text).map((run, index) => (
        // A run has no id: its place in the block is its name.
        <ChangedRun key={index} run={run} />
      ))}
    </Block>
  );
}

function InstructionRows() {
  const { meta } = useVariantC();
  const view = useWorkflowView();
  const rows = instructionRows(meta.previous, view);
  if (rows.length === 0) {
    return (
      <p className="text-muted-foreground">
        {view.form === "message" ? "The message has no text." : "The Workflow has no instructions."}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {rows.map((row, index) => (
        // A block has no id: its place in the list is its name.
        <InstructionRow key={`${row.kind}:${index}`} row={row} />
      ))}
    </div>
  );
}

function EditButton() {
  const { actions } = useVariantC();
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label="Change the text by hand"
            className="text-muted-foreground"
            onClick={() => actions.setInstructionsEditing(true)}
          />
        }
      >
        <RiPencilLine />
      </TooltipTrigger>
      <TooltipContent side="top">Change the text by hand</TooltipContent>
    </Tooltip>
  );
}

/** "Instructions" for a Run, "Message" for a Workflow that sends a message. */
export function InstructionsPart({ children }: { children: string }) {
  const { state } = useVariantC();
  if (state.instructionsEditing) return <InstructionsEditor>{children}</InstructionsEditor>;
  return (
    <section className="flex flex-col gap-2">
      <div className="-my-1 flex h-6 items-center justify-between">
        <PartHeading>{children}</PartHeading>
        <EditButton />
      </div>
      <InstructionRows />
    </section>
  );
}
