// PROTOTYPE — throwaway. It opens each page and each state of the Settings pages prototype
// (wayfinder ticket #1739) in the built app and saves a picture of it. Delete this file with the
// settings-prototype files.

import { expect, test } from "./cogwork.mjs";

const pages = [
  "general",
  "appearance",
  "chat",
  "diffs",
  "keybindings",
  "harnesses",
  "tools",
  "threads",
  "projects",
  "source-control",
  "worktrees",
  "about",
  "archive",
];
const projectPages = ["harnesses", "tools", "threads", "projects", "source-control", "worktrees", "archive"];

const open = (window, place) =>
  window.evaluate((hash) => {
    globalThis.location.hash = hash;
  }, place);

test("Each page of the Settings pages prototype shows with no error", async ({ cogwork }) => {
  const { window, capture } = cogwork;
  const errors = [];
  window.on("pageerror", (error) => errors.push(error.message));
  window.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  const show = async (label, place) => {
    await open(window, place);
    await expect(window.getByText("Keybindings").first()).toBeVisible();
    await window.waitForTimeout(500);
    await capture(label);
  };

  await window.setViewportSize({ width: 1440, height: 1000 });
  for (const page of pages) await show(`machine-${page}`, `/settings-prototype?page=${page}`);
  for (const page of projectPages)
    await show(`project-cogwork-${page}`, `/settings-prototype?page=${page}&project=prj_cogwork`);
  for (const page of ["projects", "worktrees", "general"])
    await show(`project-billing-${page}`, `/settings-prototype?page=${page}&project=prj_billing`);
  for (const variant of ["A", "B", "C"]) {
    await show(`problem-${variant}`, `/settings-prototype?page=worktrees&project=prj_billing&problem=${variant}`);
    await show(`words-${variant}`, `/settings-prototype?page=worktrees&project=prj_cogwork&words=${variant}`);
  }
  await show("jump", "/settings-prototype?page=worktrees&jump=setting-worktrees.branchPrefix");

  expect(errors).toEqual([]);
});
