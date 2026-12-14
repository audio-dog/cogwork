import { type FileContribution, RunPlanInstruction, RunPlanResource } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";

import { make } from "./context-assembler";
import { config, type CopyCall, request, stubFs } from "./context-assembler-fixtures";

describe("ContextAssembler.assemble", () => {
  it.effect("yields user Rules, repo, and playbook layers in precedence order", () =>
    Effect.gen(function* () {
      const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
      const assembler = make(
        config,
        stubFs(
          {
            "/home/.agents/rules/global.md": "global rules",
            "/home/.agents/rules/react.md": "react rules",
            "/home/.agents/rules/notes.txt": "not a Rule",
            "/home/.agents/rules/nested/ignored.md": "nested Rule",
            "/repos/app/AGENTS.md": "repo root rules",
            "/repos/app/packages/web/AGENTS.md": "web package rules",
            "/engine/operating-instructions/implement-agent/INSTRUCTIONS.md": "implement instructions body",
          },
          copies,
        ),
      );

      const assembled = yield* assembler.assemble(request);

      assert.deepStrictEqual(
        [...assembled.layers],
        [
          { kind: "rules", source: "/home/.agents/rules/global.md", content: "global rules" },
          { kind: "rules", source: "/home/.agents/rules/react.md", content: "react rules" },
          { kind: "repo", source: "/repos/app/AGENTS.md", content: "repo root rules" },
          { kind: "repo", source: "/repos/app/packages/web/AGENTS.md", content: "web package rules" },
          {
            kind: "operating-instructions",
            source:
              "/home/.cogwork/cache/run-plans/run-72-75-6e-2d-63-6f-6e-74-65-78-74-2d-74-65-73-74/operating-instructions/implement-agent/INSTRUCTIONS.md",
            content: "implement instructions body",
          },
        ],
      );
    }),
  );

  it.effect("places repository, private, and Plugin Rules before Operating Instructions", () =>
    Effect.gen(function* () {
      const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
      const repoRule = "/repos/app/.agents/rules/style.md";
      const privateRule = "/home/.cogwork/workspaces/ws/rules/private.md";
      const pluginRule = "/home/.cogwork/plugins/linear/rules/issues.md";
      const assembler = make(
        config,
        stubFs(
          {
            "/home/.agents/rules/global.md": "global rules",
            "/repos/app/AGENTS.md": "repo instructions",
            [repoRule]: "repo rules",
            [privateRule]: "private rules",
            [pluginRule]: "plugin rules",
            "/engine/operating-instructions/implement-agent/INSTRUCTIONS.md": "implement instructions body",
          },
          copies,
        ),
      );

      const assembled = yield* assembler.assemble({
        ...request,
        contributions: [
          {
            id: "local:private/rules/private",
            authority: "local:private",
            kind: "rules",
            localName: "private",
            file: privateRule,
          },
          {
            id: "local:repo/rules/style",
            authority: "local:repo",
            kind: "rules",
            localName: "style",
            file: repoRule,
          },
          {
            id: "plugin:linear/rules/issues",
            authority: "plugin:linear",
            kind: "rules",
            localName: "issues",
            file: pluginRule,
          },
        ],
      });

      assert.deepStrictEqual(
        assembled.layers.map((layer) => layer.content),
        [
          "global rules",
          "repo instructions",
          "repo rules",
          "private rules",
          "plugin rules",
          "implement instructions body",
        ],
      );
    }),
  );

  it.effect("reads each Rules contribution once", () =>
    Effect.gen(function* () {
      const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
      const reads = yield* Ref.make(0);
      const rule = "/repos/app/.agents/rules/style.md";
      const base = stubFs(
        { "/engine/operating-instructions/implement-agent/INSTRUCTIONS.md": "operating-instructions" },
        copies,
      );
      const assembler = make(config, {
        ...base,
        readFile: (target) =>
          target === rule
            ? Ref.update(reads, (count) => count + 1).pipe(Effect.as("rule content"))
            : base.readFile(target),
      });

      const assembled = yield* assembler.assemble({
        ...request,
        contributions: [
          {
            id: "local:repo/rules/style",
            authority: "local:repo",
            kind: "rules",
            localName: "style",
            file: rule,
          },
        ],
      });

      assert.strictEqual(yield* Ref.get(reads), 1);
      assert.deepStrictEqual(assembled.sources, []);
    }),
  );

  it.effect("skips absent user Rules and repo levels with no AGENTS.md", () =>
    Effect.gen(function* () {
      const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
      const assembler = make(
        config,
        stubFs(
          {
            "/repos/app/packages/web/AGENTS.md": "web package rules",
            "/engine/operating-instructions/implement-agent/INSTRUCTIONS.md": "implement instructions body",
          },
          copies,
        ),
      );

      const assembled = yield* assembler.assemble(request);

      assert.deepStrictEqual(
        assembled.layers.map((layer) => layer.kind),
        ["repo", "operating-instructions"],
      );
    }),
  );

  it.effect("treats a whitespace-only AGENTS.md as absent", () =>
    Effect.gen(function* () {
      const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
      const assembler = make(
        config,
        stubFs(
          {
            "/repos/app/AGENTS.md": "   \n\t  ",
            "/engine/operating-instructions/implement-agent/INSTRUCTIONS.md": "implement instructions body",
          },
          copies,
        ),
      );

      const assembled = yield* assembler.assemble({ ...request, cwd: "/repos/app" });

      assert.deepStrictEqual(
        assembled.layers.map((layer) => layer.kind),
        ["operating-instructions"],
      );
    }),
  );

  it.effect("fails when an admitted contribution has no readable source", () =>
    Effect.gen(function* () {
      const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
      const assembler = make(
        config,
        stubFs({ "/engine/operating-instructions/implement-agent/INSTRUCTIONS.md": "instructions" }, copies),
      );
      const contribution = {
        id: "local:private/skill/missing",
        authority: "local:private",
        kind: "skill",
        localName: "missing",
        file: "/home/.cogwork/workspaces/ws/skills/missing/SKILL.md",
      } satisfies FileContribution;

      const error = yield* Effect.flip(assembler.assemble({ ...request, contributions: [contribution] }));

      assert.strictEqual(
        Predicate.isTagged(error, "ContextAssemblerError") ? error.source : null,
        contribution.file,
      );
      assert.include(error.message, contribution.id);
    }),
  );

  it.effect("trims file content so every layer and resource satisfies the Run Plan contract", () =>
    Effect.gen(function* () {
      const copies = yield* Ref.make<ReadonlyArray<CopyCall>>([]);
      const assembler = make(
        config,
        stubFs(
          {
            "/home/.agents/rules/global.md": "global rules\n",
            "/repos/app/AGENTS.md": "repo root rules\n\n",
            "/engine/operating-instructions/implement-agent/INSTRUCTIONS.md": "implement instructions body\n",
            "/engine/operating-instructions/implement-agent/GUIDE.md": "guide body\n",
            "/engine/operating-instructions/implement-agent/BLANK.md": "\n  \n",
          },
          copies,
        ),
      );

      const assembled = yield* assembler.assemble(request);

      assert.deepStrictEqual(
        assembled.layers.map(({ content }) => content),
        ["global rules", "repo root rules", "implement instructions body"],
      );
      assert.deepStrictEqual(assembled.operatingInstructionResources, [
        { source: `${assembled.operatingInstructionsPath}/GUIDE.md`, content: "guide body" },
      ]);
      assert.deepStrictEqual(
        assembled.layers.map((layer) => RunPlanInstruction.make({ ...layer }).content),
        ["global rules", "repo root rules", "implement instructions body"],
      );
      assert.deepStrictEqual(
        assembled.operatingInstructionResources.map((resource) => RunPlanResource.make(resource).content),
        ["guide body"],
      );
    }),
  );
});
