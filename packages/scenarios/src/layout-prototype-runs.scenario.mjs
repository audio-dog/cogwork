// PROTOTYPE — throwaway. It opens each variant of the prototype "the Workflows and the Runs in the
// main layout" (wayfinder ticket #1755) in the built app and saves a picture of each place. Delete
// this file with the layout-prototype files.

import { expect, test } from "./cogwork.mjs";

// The router has a memory history, and the prototype reads its place from the hash of the window.
const open = (window, place) =>
  window.evaluate((hash) => {
    globalThis.location.hash = hash;
  }, place);

const settle = (window) => window.waitForTimeout(400);

test("Each layout variant shows the threads, the Runs and the Workflows with no error", async ({
  cogwork,
}) => {
  const { window, capture } = cogwork;
  const errors = [];
  window.on("pageerror", (error) => errors.push(error.message));
  window.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await open(window, "/layout-prototype?layout=A");
  await expect(window.getByRole("tab", { name: /Runs/ })).toBeVisible();
  await settle(window);
  await capture("A-threads");
  await window.getByRole("tab", { name: /Runs/ }).click();
  await window.getByRole("button", { name: /Open Instance Command/ }).click();
  await settle(window);
  await capture("A-runs-open");
  await window.getByRole("tab", { name: "Workflows" }).click();
  await window.getByRole("button", { name: "Implement" }).first().click();
  await settle(window);
  await capture("A-workflows");

  await open(window, "/layout-prototype?layout=B");
  await expect(window.getByRole("button", { name: "Chats" })).toBeVisible();
  await settle(window);
  await capture("B-all");
  await window.getByRole("button", { name: "Runs", exact: true }).click();
  await window.getByRole("button", { name: /Release Notes Wording/ }).click();
  await settle(window);
  await capture("B-runs-open");
  await window.getByRole("button", { name: /Needs you/ }).click();
  await settle(window);
  await capture("B-needs-you");
  await window.getByRole("button", { name: "Triage" }).click();
  await settle(window);
  await capture("B-workflows");

  await open(window, "/layout-prototype?layout=C&surface=runs");
  await expect(window.getByRole("table")).toBeVisible();
  await settle(window);
  await capture("C-runs");
  await window.getByRole("row", { name: /CLI Output Recorder/ }).click();
  await settle(window);
  await capture("C-run-open");
  await window
    .getByRole("button", { name: /Needs you/ })
    .first()
    .click();
  await settle(window);
  await capture("C-needs-you");
  await window.getByRole("button", { name: "Workflows" }).click();
  await window.getByRole("button", { name: "Follow-up" }).click();
  await settle(window);
  await capture("C-workflows");

  await open(window, "/layout-prototype?layout=D");
  await window
    .getByRole("button", { name: /Open Instance Command/ })
    .first()
    .click();
  await settle(window);
  await capture("D-needs-you-run-open");
  await window.getByRole("button", { name: /Needs you/ }).click();
  await window.mouse.move(1000, 600);
  await settle(window);
  await capture("D-all");
  await window.getByRole("button", { name: "Runs", exact: true }).click();
  await window.getByRole("button", { name: /Completion Card/ }).click();
  await settle(window);
  await capture("D-queued-run");
  await settle(window);
  await capture("D-runs");
  await window.getByRole("button", { name: "Filter by Workflow" }).click();
  await window.getByRole("menuitemradio", { name: "Implement" }).click();
  await settle(window);
  await capture("D-runs-implement");
  await window.getByRole("button", { name: "Workflows", exact: true }).click();
  await settle(window);
  await capture("D-workflows");
  await window.getByRole("button", { name: "Workflows", exact: true }).click();
  await window.evaluate(() => {
    document.querySelector('[data-slot="sidebar-wrapper"]')?.style.setProperty("--sidebar-width", "13rem");
  });
  await settle(window);
  await capture("D-narrow");
  await window.getByRole("button", { name: /^Runs/ }).click();
  await settle(window);
  await capture("D-narrow-menu");

  expect(errors).toEqual([]);
});
