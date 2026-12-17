// PROTOTYPE — throwaway. The typed tool step and the message time that each scripted chat of the
// chat home layout prototype (wayfinder ticket #1535) builds its turns from.
// Delete this file with the other layout-prototype files.

import type { TanStackWriter } from "@shadcn/helpers/tanstack-ai";
import type { AnyClientTool } from "@tanstack/ai-client";

import type { PrototypeTools, ToolName } from "./layout-prototype-chat-tools";

export type Writer = TanStackWriter<AnyClientTool[]>;

interface ToolStep<Name extends ToolName> {
  readonly input: PrototypeTools[Name]["input"];
  readonly output?: PrototypeTools[Name]["output"];
  /** The time between the input and the output, while the row shows that the tool runs. */
  readonly runMs?: number;
  readonly error?: string;
}

/** A typed `writer.tool`. A step with no output stays open: it runs, or it waits for the person. */
export function tool<Name extends ToolName>(writer: Writer, name: Name, step: ToolStep<Name>) {
  const handle = writer.tool(name, { input: step.input }).sleep(step.runMs ?? 0);
  if (step.error !== undefined) return handle.error(step.error);
  if (step.output === undefined) return handle;
  return handle.output(step.output);
}

export const at = (minute: number) => ({
  createdAt: `2026-12-14T${String(17 + Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}:00.000Z`,
});
