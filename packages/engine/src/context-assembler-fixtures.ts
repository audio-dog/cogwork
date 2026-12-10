import { RunId, WorkspaceId } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import type { AssembleRequest } from "./context-assembler";
import type { ContextFsService } from "./context-fs";

export interface CopyCall {
  readonly source: string;
  readonly dest: string;
}

export interface WriteCall {
  readonly target: string;
  readonly content: string;
}

export interface StubFsOptions {
  readonly directories?: ReadonlyArray<string>;
  readonly removals?: Ref.Ref<ReadonlyArray<string>>;
  readonly writes?: Ref.Ref<ReadonlyArray<WriteCall>>;
}

export const config = {
  homeDir: "/home/.cogwork",
  runPlansDir: "/home/.cogwork/cache/run-plans",
  userAgentsDir: "/home/.agents",
  operatingInstructionsDir: "/engine/operating-instructions",
};

export const request: AssembleRequest = {
  runId: RunId.make("run-context-test"),
  workspace: WorkspaceId.make("gh"),
  cwd: "/repos/app/packages/web",
  projectRoot: "/repos/app",
  operatingInstructions: "implement-agent",
  contributions: [],
};

const copiedSource = (calls: ReadonlyArray<CopyCall>, target: string) => {
  const copy = calls.findLast(({ dest }) => target === dest || target.startsWith(`${dest}/`));
  return copy ? `${copy.source}${target.slice(copy.dest.length)}` : target;
};

const stubDirectoryEntries = (
  files: Record<string, string>,
  calls: ReadonlyArray<CopyCall>,
  target: string,
) => {
  const resolved = copiedSource(calls, target);
  const entries = Object.keys(files)
    .filter((file) => file.startsWith(`${resolved}/`))
    .map((file) => file.slice(resolved.length + 1));
  const mountedEntries = calls
    .filter(({ dest }) => dest.startsWith(`${target}/`))
    .flatMap(({ source, dest }) =>
      Object.keys(files)
        .filter((file) => file.startsWith(`${source}/`))
        .map((file) => `${dest.slice(target.length + 1)}/${file.slice(source.length + 1)}`),
    );
  return [...entries, ...mountedEntries];
};

export const stubFs = (
  files: Record<string, string>,
  copies: Ref.Ref<ReadonlyArray<CopyCall>>,
  { directories = [], removals, writes }: StubFsOptions = {},
): ContextFsService => ({
  directoryExists: (target) =>
    Effect.succeed(
      directories.includes(target) || Object.keys(files).some((file) => file.startsWith(`${target}/`)),
    ),
  readFile: (target) =>
    Ref.get(copies).pipe(Effect.map((calls) => files[copiedSource(calls, target)] ?? null)),
  readDirectory: (target, options) =>
    Ref.get(copies).pipe(
      Effect.map((calls) =>
        stubDirectoryEntries(files, calls, target).filter(
          (name) => options?.recursive || !name.includes("/"),
        ),
      ),
    ),
  writeFile: (target, content) =>
    writes ? Ref.update(writes, (calls) => [...calls, { target, content }]) : Effect.void,
  copyDirectory: (source, dest) => Ref.update(copies, (xs) => [...xs, { source, dest }]),
  removeDirectory: (target) =>
    removals ? Ref.update(removals, (targets) => [...targets, target]) : Effect.void,
});
