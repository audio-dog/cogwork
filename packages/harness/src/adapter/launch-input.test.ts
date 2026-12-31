import { assert, describe, it } from "@effect/vitest";
import * as Redacted from "effect/Redacted";

import { type CanChange, changedLaunchFields, compareLaunchInputs, type LaunchInput } from "./launch-input";

const launchInput = (changes: Partial<LaunchInput> = {}): LaunchInput => ({
  harness: "claude",
  account: { id: "work", folder: "/accounts/work", binaryPath: null, launchArguments: [], variables: {} },
  folder: "/projects/cogwork",
  folders: [{ path: "/skills", prefix: "cogwork" }],
  environment: { PATH: "/bin", API_KEY: Redacted.make("key-1") },
  cogworkEntry: { address: "http://127.0.0.1:4100/mcp", token: Redacted.make("token-1") },
  model: "opus",
  readsPersonSettings: true,
  ...changes,
});

const changesModel: CanChange = (_, field) => field === "model";

describe("changedLaunchFields", () => {
  it.each<{ readonly name: string; readonly next: LaunchInput; readonly fields: ReadonlyArray<string> }>([
    { name: "equal values in new objects", next: launchInput(), fields: [] },
    {
      name: "a different token with the same address",
      next: launchInput({
        cogworkEntry: { address: "http://127.0.0.1:4100/mcp", token: Redacted.make("token-2") },
      }),
      fields: [],
    },
    {
      name: "a different address",
      next: launchInput({
        cogworkEntry: { address: "http://127.0.0.1:4200/mcp", token: Redacted.make("token-1") },
      }),
      fields: ["cogworkEntry"],
    },
    { name: "no entry", next: launchInput({ cogworkEntry: null }), fields: ["cogworkEntry"] },
    {
      name: "a different redacted value",
      next: launchInput({ environment: { PATH: "/bin", API_KEY: Redacted.make("key-2") } }),
      fields: ["environment"],
    },
    {
      name: "setting sources in only one of the two",
      next: launchInput({ settingSources: ["project"] }),
      fields: ["settingSources"],
    },
    {
      name: "two fields",
      next: launchInput({ model: null, folders: [] }),
      fields: ["folders", "model"],
    },
  ])("[PO-22] names the fields that differ: $name", ({ next, fields }) => {
    assert.sameMembers([...changedLaunchFields(launchInput(), next)], [...fields]);
    assert.sameMembers([...changedLaunchFields(next, launchInput())], [...fields]);
  });
});

describe("compareLaunchInputs", () => {
  const atStart = launchInput();
  const live = { atStart, current: atStart };

  it.each<{
    readonly name: string;
    readonly canChange: CanChange | undefined;
    readonly next: LaunchInput;
    readonly result: string;
  }>([
    { name: "no difference", canChange: undefined, next: launchInput(), result: "same" },
    {
      name: "a field that the adapter can change",
      canChange: changesModel,
      next: launchInput({ model: "sonnet" }),
      result: "change-in-process",
    },
    {
      name: "one of two fields that the adapter cannot change",
      canChange: changesModel,
      next: launchInput({ model: "sonnet", folder: "/projects/other" }),
      result: "new-process",
    },
    {
      name: "an adapter that can change nothing",
      canChange: undefined,
      next: launchInput({ model: "sonnet" }),
      result: "new-process",
    },
  ])("[PO-22] $name gives $result", ({ canChange, next, result }) => {
    assert.strictEqual(compareLaunchInputs(canChange, live, next), result);
  });

  it("[PO-22] a change back to the start values is a change of the process that changed", () => {
    const changed = { atStart, current: launchInput({ model: "sonnet" }) };

    assert.strictEqual(compareLaunchInputs(changesModel, changed, atStart), "change-in-process");
  });

  it("[PO-22] the start values decide what the process can change", () => {
    const whenStartedWithOpus: CanChange = (start, field) => field === "model" && start.model === "opus";
    const changed = { atStart, current: launchInput({ model: "sonnet" }) };

    assert.strictEqual(
      compareLaunchInputs(whenStartedWithOpus, changed, launchInput({ model: "haiku" })),
      "change-in-process",
    );
  });
});
