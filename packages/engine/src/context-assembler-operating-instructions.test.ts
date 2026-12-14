import { WorkflowNodeId } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";

import { make } from "./context-assembler";
import {
  config,
  type CopyCall,
  request,
  stubFs,
  type StubFsOptions,
  type WriteCall,
} from "./context-assembler-fixtures";

const workspaceOverrideDir = "/home/.cogwork/workspaces/gh/operating-instructions/implement-agent";
const engineInstructions = {
  "/engine/operating-instructions/implement-agent/INSTRUCTIONS.md": "engine instructions",
};

const assertInvalidWorkspaceOverride = (files: Record<string, string>, options?: StubFsOptions) =>
  Effect.gen(function* () {
    const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
    const assembler = make(config, stubFs(files, copies, options));

    const error = yield* Effect.flip(assembler.assemble(request));

    assert.strictEqual(error._tag, "ContextAssemblerError");
    assert.strictEqual(
      Predicate.isTagged(error, "ContextAssemblerError") ? error.source : null,
      `${workspaceOverrideDir}/INSTRUCTIONS.md`,
    );
    assert.include(error.message, `${workspaceOverrideDir}/INSTRUCTIONS.md`);
    assert.deepStrictEqual(yield* Ref.get(copies), []);
  });

describe("ContextAssembler.assemble", () => {
  it.effect("provisions Operating Instructions host-side and keeps the worktree clean", () =>
    Effect.gen(function* () {
      const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
      const assembler = make(
        config,
        stubFs(
          {
            "/engine/operating-instructions/implement-agent/INSTRUCTIONS.md": "implement instructions body",
            "/engine/operating-instructions/implement-agent/GUIDE.md": "guide body",
            "/engine/operating-instructions/implement-agent/examples/example.md": "example body",
          },
          copies,
        ),
      );

      const assembled = yield* assembler.assemble(request);

      assert.strictEqual(
        assembled.operatingInstructionsPath,
        "/home/.cogwork/cache/run-plans/run-72-75-6e-2d-63-6f-6e-74-65-78-74-2d-74-65-73-74/operating-instructions/implement-agent",
      );
      assert.deepStrictEqual(yield* Ref.get(copies), [
        {
          source: "/engine/operating-instructions/implement-agent",
          dest: "/home/.cogwork/cache/run-plans/run-72-75-6e-2d-63-6f-6e-74-65-78-74-2d-74-65-73-74/operating-instructions/implement-agent",
        },
        {
          source: "/engine/operating-instructions/shared/test-value",
          dest: "/home/.cogwork/cache/run-plans/run-72-75-6e-2d-63-6f-6e-74-65-78-74-2d-74-65-73-74/operating-instructions/implement-agent/test-value",
        },
      ]);
      assert.isTrue(assembled.operatingInstructionsPath.startsWith(config.homeDir));
      assert.isFalse(assembled.operatingInstructionsPath.startsWith(request.projectRoot));
      assert.isFalse(assembled.operatingInstructionsPath.startsWith(request.cwd));
      assert.deepStrictEqual(assembled.operatingInstructionResources, [
        {
          source: `${assembled.operatingInstructionsPath}/GUIDE.md`,
          content: "guide body",
        },
        {
          source: `${assembled.operatingInstructionsPath}/examples/example.md`,
          content: "example body",
        },
      ]);
    }),
  );

  it.effect("builds the Workflow Operating Instructions ladder and host entry point", () =>
    Effect.gen(function* () {
      const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
      const writes = yield* Ref.make<ReadonlyArray<WriteCall>>([]);
      const assembler = make(
        config,
        stubFs(
          {
            "/engine/operating-instructions/implement-agent/INSTRUCTIONS.md": "package entry point",
            "/engine/operating-instructions/implement-agent/GUIDE.md": "package guide",
            "/engine/operating-instructions/shared/test-value/TEST-VALUE.md": "test-value bar",
          },
          copies,
          { writes },
        ),
      );

      const assembled = yield* assembler.assemble({
        ...request,
        operatingInstructions: {
          instructionPackage: "implement-agent",
          instruction: "Keep the change focused.",
          questions: [
            {
              id: WorkflowNodeId.make("decision"),
              text: "What should happen?",
              choices: [
                { id: WorkflowNodeId.make("ship"), name: "Ship it" },
                { id: WorkflowNodeId.make("stop"), name: "Stop" },
              ],
            },
          ],
          hints: [{ field: "summary", text: "Keep it short." }],
        },
      });

      assert.deepStrictEqual(
        assembled.layers.slice(-5).map(({ source, content }) => ({ source, content })),
        [
          {
            source: `${assembled.operatingInstructionsPath}/INSTRUCTIONS.md`,
            content: "package entry point",
          },
          {
            source: "Workflow Operation inline instruction",
            content: "Keep the change focused.",
          },
          {
            source: "Engine Workflow framing",
            content:
              "Use the Work Context as the brief.\nReturn the answer through the structured result.\nCogwork performs the output actions.",
          },
          {
            source: "Workflow Operation questions",
            content: "Questions:\n- `decision`: What should happen?\n  - `ship`: Ship it\n  - `stop`: Stop",
          },
          {
            source: "Workflow Operation input hints",
            content: "Input hints:\n- `summary`: Keep it short.",
          },
        ],
      );
      assert.deepStrictEqual(assembled.operatingInstructionResources, [
        { source: `${assembled.operatingInstructionsPath}/GUIDE.md`, content: "package guide" },
        {
          source: `${assembled.operatingInstructionsPath}/test-value/TEST-VALUE.md`,
          content: "test-value bar",
        },
      ]);
      assert.deepStrictEqual(yield* Ref.get(writes), [
        {
          target: `${assembled.operatingInstructionsPath}/INSTRUCTIONS.md`,
          content: assembled.layers
            .slice(-5)
            .map(({ content }) => content)
            .join("\n\n"),
        },
      ]);
    }),
  );

  it.effect("builds host Operating Instructions without a package", () =>
    Effect.gen(function* () {
      const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
      const writes = yield* Ref.make<ReadonlyArray<WriteCall>>([]);
      const assembler = make(config, stubFs({}, copies, { writes }));

      const assembled = yield* assembler.assemble({
        ...request,
        operatingInstructions: {
          instructionPackage: null,
          instruction: "Summarize the item.",
          questions: [],
          hints: [],
        },
      });

      assert.strictEqual(
        assembled.operatingInstructionsPath,
        "/home/.cogwork/cache/run-plans/run-72-75-6e-2d-63-6f-6e-74-65-78-74-2d-74-65-73-74/operating-instructions/workflow-operation",
      );
      assert.deepStrictEqual(
        assembled.layers.slice(-2).map(({ content }) => content),
        [
          "Summarize the item.",
          "Use the Work Context as the brief.\nReturn the answer through the structured result.\nCogwork performs the output actions.",
        ],
      );
      assert.deepStrictEqual(assembled.operatingInstructionResources, []);
      assert.deepStrictEqual(yield* Ref.get(copies), []);
      assert.lengthOf(yield* Ref.get(writes), 1);
    }),
  );

  const testValue = { bundle: "test-value", file: "TEST-VALUE.md", content: "test-value bar" };
  const stackRules = { bundle: "stack-rules", file: "STACK-RULES.md", content: "stack rules" };

  it.effect.each([
    { operatingInstructions: "implement-agent", shared: [testValue] },
    { operatingInstructions: "follow-up-agent", shared: [testValue] },
    { operatingInstructions: "stacked-implement-agent", shared: [testValue, stackRules] },
    { operatingInstructions: "stacked-follow-up-agent", shared: [testValue, stackRules] },
  ])("provisions the shared resources of $operatingInstructions", ({ operatingInstructions, shared }) =>
    Effect.gen(function* () {
      const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
      const assembler = make(
        config,
        stubFs(
          {
            [`/engine/operating-instructions/${operatingInstructions}/INSTRUCTIONS.md`]: `${operatingInstructions} instructions`,
            "/engine/operating-instructions/shared/test-value/TEST-VALUE.md": testValue.content,
            "/engine/operating-instructions/shared/stack-rules/STACK-RULES.md": stackRules.content,
          },
          copies,
        ),
      );

      const assembled = yield* assembler.assemble({ ...request, operatingInstructions });

      assert.deepStrictEqual(yield* Ref.get(copies), [
        {
          source: `/engine/operating-instructions/${operatingInstructions}`,
          dest: assembled.operatingInstructionsPath,
        },
        ...shared.map(({ bundle }) => ({
          source: `/engine/operating-instructions/shared/${bundle}`,
          dest: `${assembled.operatingInstructionsPath}/${bundle}`,
        })),
      ]);
      assert.sameDeepMembers(
        [...assembled.operatingInstructionResources],
        shared.map(({ bundle, file, content }) => ({
          source: `${assembled.operatingInstructionsPath}/${bundle}/${file}`,
          content,
        })),
      );
    }),
  );

  it.effect("replaces Operating Instructions with the Workspace override", () =>
    Effect.gen(function* () {
      const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
      const assembler = make(
        config,
        stubFs(
          {
            ...engineInstructions,
            [`${workspaceOverrideDir}/INSTRUCTIONS.md`]: "workspace instructions",
            [`${workspaceOverrideDir}/GUIDE.md`]: "workspace guide",
          },
          copies,
        ),
      );

      const assembled = yield* assembler.assemble(request);

      assert.deepStrictEqual(assembled.layers.at(-1), {
        kind: "operating-instructions",
        source: `${workspaceOverrideDir}/INSTRUCTIONS.md`,
        content: "workspace instructions",
      });
      assert.deepStrictEqual(assembled.operatingInstructionResources, [
        { source: `${workspaceOverrideDir}/GUIDE.md`, content: "workspace guide" },
      ]);
      assert.deepStrictEqual(yield* Ref.get(copies), [
        { source: workspaceOverrideDir, dest: assembled.operatingInstructionsPath },
      ]);
    }),
  );

  it.effect("fails when a Workspace override has no INSTRUCTIONS.md", () =>
    assertInvalidWorkspaceOverride(engineInstructions, { directories: [workspaceOverrideDir] }),
  );

  it.effect("fails when a Workspace override has a whitespace-only INSTRUCTIONS.md", () =>
    assertInvalidWorkspaceOverride({
      ...engineInstructions,
      [`${workspaceOverrideDir}/INSTRUCTIONS.md`]: " \n\t ",
    }),
  );

  it.effect("removes the isolated run directory during cleanup", () =>
    Effect.gen(function* () {
      const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
      const removals = yield* Ref.make<ReadonlyArray<string>>([]);
      const assembler = make(config, stubFs({}, copies, { removals }));

      yield* assembler.cleanup(request.runId);

      assert.deepStrictEqual(yield* Ref.get(removals), [
        "/home/.cogwork/cache/run-plans/run-72-75-6e-2d-63-6f-6e-74-65-78-74-2d-74-65-73-74",
      ]);
    }),
  );

  it.effect("fails when Operating Instructions have no readable INSTRUCTIONS.md", () =>
    Effect.gen(function* () {
      const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
      const assembler = make(config, stubFs({ "/repos/app/AGENTS.md": "repo root rules" }, copies));

      const error = yield* Effect.flip(assembler.assemble(request));

      assert.strictEqual(error._tag, "ContextAssemblerError");
      assert.include(error.message, "implement-agent");
      assert.deepStrictEqual(yield* Ref.get(copies), []);
    }),
  );

  it.effect("fails when the isolated Operating Instructions copy has no INSTRUCTIONS.md", () =>
    Effect.gen(function* () {
      const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
      const base = stubFs(
        { "/engine/operating-instructions/implement-agent/INSTRUCTIONS.md": "operating-instructions" },
        copies,
      );
      const assembler = make(config, {
        ...base,
        readFile: (target) =>
          target.startsWith(`${config.runPlansDir}/`) ? Effect.succeed(null) : base.readFile(target),
      });

      const error = yield* Effect.flip(assembler.assemble(request));

      assert.strictEqual(error._tag, "ContextAssemblerError");
      assert.lengthOf(yield* Ref.get(copies), 1);
    }),
  );
});
