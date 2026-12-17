// PROTOTYPE of wayfinder ticket #1728: the Harness definition of `@tanstack/ai-harness` that the
// thread stream of the daemon runs. The Claude Code adapter keeps the CLI process of a turn.

import { claudeCodeText } from "@tanstack/ai-claude-code";
import { type AnyHarness, defineHarness, type HarnessPlugin } from "@tanstack/ai-harness";
import { defineSandbox, withSandbox } from "@tanstack/ai-sandbox";
import { localProcessSandbox } from "@tanstack/ai-sandbox-local-process";

export interface ClaudeCodeThreadHarnessOptions {
  /** The command of the CLI: `claude`, or the fake CLI of a Scenario. */
  readonly executable: string;
  readonly model: string;
  /** The folder that each turn of each thread runs in. */
  readonly directory: string;
}

export const claudeCodeThreadHarness =
  ({ executable, model, directory }: ClaudeCodeThreadHarnessOptions) =>
  (plugin: HarnessPlugin): AnyHarness =>
    defineHarness({
      name: "cogwork/claude-code-thread",
      adapter: claudeCodeText(model, {
        claudeExecutable: executable,
        cwd: ".",
        permissionMode: "default",
        emitDiff: false,
        // The CLI reads the login of some machines from the user settings. Without them it says "Not logged in".
        settingSources: ["user", "project"],
      }),
      middleware: [
        withSandbox(
          defineSandbox({
            id: "cogwork-claude-code-thread",
            provider: localProcessSandbox({ dir: directory }),
            lifecycle: { reuse: "none", snapshot: "none", destroyOnComplete: true },
          }),
        ),
      ],
      plugins: () => [plugin],
    });
