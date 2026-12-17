// PROTOTYPE — throwaway. It opens each place of the Workflow editor prototype (wayfinder ticket
// #1536) in the built app and saves a picture of it. Delete this file with the
// workflow-editor-prototype files.

import { expect, test } from "./cogwork.mjs";

const variants = ["A", "B", "C", "D"];
const workflows = ["implement", "escalate", "morning-summary", "granola-to-issue", "correct-the-findings"];
const places = variants.flatMap((variant) => workflows.map((workflow) => ({ variant, workflow })));

// The router has a memory history, and the prototype reads its place from the hash of the window.
const open = (window, place) =>
  window.evaluate((hash) => {
    globalThis.location.hash = hash;
  }, place);

test("Each variant of the Workflow editor prototype shows each kind of Workflow with no error", async ({
  cogwork,
}) => {
  const { window, capture } = cogwork;
  const errors = [];
  window.on("pageerror", (error) => errors.push(error.message));
  window.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  for (const { variant, workflow } of places) {
    await open(window, `/layout-prototype?surface=workflows&editor=${variant}&workflow=${workflow}`);
    await expect(window.getByRole("tab", { name: "Definitions" })).toBeVisible();
    await window.waitForTimeout(400);
    await capture(`${variant}-${workflow}`);
  }

  await window.getByRole("button", { name: "Import" }).click();
  await capture("import-choose");
  await window.getByRole("button", { name: "A Workflow that needs a server that is not connected" }).click();
  await capture("import-review");

  await open(window, "/layout-prototype");
  await window.getByRole("button", { name: "Review each agent pull request" }).first().click();
  await capture("chat-thread");

  expect(errors).toEqual([]);
});
