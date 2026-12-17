// PROTOTYPE — throwaway. The home composer card and the headline of the home screen of the chat home layout prototype (wayfinder ticket #1535), after t3code `ComposerSurface.tsx`, `ComposerSurface.ContextStrip`, `ChatView.tsx` and `DraftHeroProjectHeading.tsx`.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { InputGroup, InputGroupAddon, InputGroupTextarea } from "@cogwork/ui/components/input-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { RiArrowUpLine, RiAttachment2, RiFolderLine, RiGitBranchLine, RiShieldLine } from "@remixicon/react";
import type { KeyboardEvent, ReactNode } from "react";

import { noProject } from "../store/layout-prototype";
import { useNewThread } from "../store/layout-prototype-thread-commands";
import { usePrototype } from "./layout-prototype-context";
import { type Harness, projects } from "./layout-prototype-data";
import { harnessGlyph } from "./layout-prototype-sidebar";
import { ProviderGlyphIcon } from "./provider-glyph";

function ComposerCard({ placeholder, children }: { placeholder: string; children: ReactNode }) {
  const newThread = useNewThread();
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    newThread.send();
  }
  return (
    <InputGroup className="rounded-2xl bg-card shadow-xs">
      <InputGroupTextarea
        aria-label="Message"
        placeholder={placeholder}
        rows={2}
        className="min-h-16 px-4 pt-4 pb-2 text-sm"
        value={newThread.draft}
        onChange={(event) => newThread.setDraft(event.currentTarget.value)}
        onKeyDown={onKeyDown}
      />
      <InputGroupAddon align="block-end" className="gap-2 px-2 pt-0 pb-2">
        <Button size="icon-sm" variant="ghost" aria-label="Attach files">
          <RiAttachment2 />
        </Button>
        <div className="ml-auto flex items-center gap-2">{children}</div>
      </InputGroupAddon>
    </InputGroup>
  );
}

function ModelControl({ harness, model }: { harness: Harness; model: string }) {
  return (
    <Button size="sm" variant="ghost">
      <ProviderGlyphIcon glyph={harnessGlyph[harness]} data-icon="inline-start" />
      {model}
      <span className="font-normal text-muted-foreground">Medium</span>
    </Button>
  );
}

function SendButton() {
  const newThread = useNewThread();
  return (
    <Button
      size="icon"
      variant="secondary"
      className="rounded-full"
      aria-label="Submit message"
      aria-disabled={!newThread.sendable}
      onClick={newThread.send}
    >
      <RiArrowUpLine />
    </Button>
  );
}

/**
 * HI-01: a control that the Harness of the thread does not have is disabled, and it gives the cause.
 * The example is Supervised on Cursor, which has no approval wait in the first build.
 */
function PermissionModeControl({ harness }: { harness: Harness }) {
  if (harness !== "cursor") {
    return (
      <Button size="xs" variant="ghost">
        <RiShieldLine data-icon="inline-start" />
        Full access
      </Button>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger render={<span />}>
        <Button size="xs" variant="ghost" disabled>
          <RiShieldLine data-icon="inline-start" />
          Full access
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top">Cursor doesn't support approvals yet.</TooltipContent>
    </Tooltip>
  );
}

/** The row below the card: where the agent works, then the branch and the Permission mode. */
function ContextStrip({ place, branch, harness }: { place: string; branch: string; harness: Harness }) {
  return (
    <div className="flex items-center gap-2 px-2 pt-2 text-muted-foreground">
      <Button size="xs" variant="ghost">
        <RiFolderLine data-icon="inline-start" />
        {place}
      </Button>
      <div className="ml-auto flex items-center gap-1">
        <Button size="xs" variant="ghost">
          <RiGitBranchLine data-icon="inline-start" />
          {branch}
        </Button>
        <PermissionModeControl harness={harness} />
      </div>
    </div>
  );
}

const placeholder = "Ask anything. @ files, $ skills, / commands";

export function HomeComposer() {
  const { failure } = useNewThread();
  return (
    <div>
      <ComposerCard placeholder={placeholder}>
        <ModelControl harness="claude" model="Opus 5" />
        <SendButton />
      </ComposerCard>
      <ContextStrip place="Current checkout" branch="main" harness="claude" />
      {failure !== undefined && (
        <p role="alert" className="px-2 pt-2 text-xs wrap-anywhere text-destructive">
          The thread did not start. {failure}
        </p>
      )}
    </div>
  );
}

const draftProjectLabel = (project: string) => (project === noProject ? "No project" : project);

/** The Project of the new thread, as a word of the headline that opens a menu. */
function DraftProjectPicker() {
  const { state, actions } = usePrototype();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="cursor-pointer rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring aria-expanded:underline">
        {draftProjectLabel(state.draftProject)}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="center" className="min-w-52">
        <DropdownMenuRadioGroup value={state.draftProject} onValueChange={actions.chooseDraftProject}>
          {projects.map((project) => (
            <DropdownMenuRadioItem key={project.name} value={project.name}>
              {project.name}
            </DropdownMenuRadioItem>
          ))}
          <DropdownMenuRadioItem value={noProject}>No project</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const headlineClassName =
  "flex w-full items-baseline justify-center gap-2 text-center text-3xl font-normal tracking-tight";
const headlineNoteClassName = "mt-2 flex h-6 w-full items-center justify-center text-sm";

export function ProjectHeadline() {
  const { actions } = usePrototype();
  return (
    <>
      <h1 className={headlineClassName}>
        <span>What should we build in</span>
        <span>
          <DraftProjectPicker />?
        </span>
      </h1>
      <p className={headlineNoteClassName}>
        <button
          type="button"
          className="cursor-pointer rounded-sm font-medium text-muted-foreground underline-offset-2 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => actions.chooseDraftProject(noProject)}
        >
          or start without a project
        </button>
      </p>
    </>
  );
}

/** TH-02, CM-41: a thread with no Project. The picker moves below the headline, as in t3code. */
export function ScratchHeadline() {
  return (
    <>
      <h1 className={headlineClassName}>What should we work on?</h1>
      <p className={headlineNoteClassName}>
        <DraftProjectPicker />
      </p>
    </>
  );
}
