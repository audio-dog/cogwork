import { assert, describe, it } from "@effect/vitest";

import { WorkspaceId } from "./base-schemas";
import { WorkflowWorkspaceSelection } from "./workflow";
import {
  baseCatalog,
  baseDocument,
  baseMachine,
  documentWith,
  machineWith,
  machineWithUndeclaredSetup,
  readinessCodesOf,
  replaceOperation,
  undeclaredWorkspace,
} from "./workflow-fixtures";
import { adviseReadiness } from "./workflow-readiness";

describe("Worktree setup readiness", () => {
  it.each([
    { name: "a read-only Operation", document: replaceOperation({ permissionProfile: "read-only" }) },
    {
      name: "an unselected Workspace",
      document: documentWith({
        workspaces: WorkflowWorkspaceSelection.cases.Listed.make({ workspaces: [WorkspaceId.make("other")] }),
      }),
    },
  ])("does not flag undeclared Worktree setup for $name", ({ document }) => {
    assert.notInclude(
      readinessCodesOf(document, baseCatalog, machineWithUndeclaredSetup),
      "worktree-setup-undeclared",
    );
  });

  it("flags each Workspace with undeclared Worktree setup that Every selects", () => {
    const second = WorkspaceId.make("second");
    const readiness = adviseReadiness(
      baseDocument,
      baseCatalog,
      machineWith({ workspaces: [...baseMachine.workspaces, { ...undeclaredWorkspace, id: second }] }),
    );

    assert.deepStrictEqual(
      readiness.filter(({ code }) => code === "worktree-setup-undeclared").map(({ message }) => message),
      [
        "Workspace second does not declare its Worktree setup. A writable Run on it waits until a person declares it",
      ],
    );
  });
});
