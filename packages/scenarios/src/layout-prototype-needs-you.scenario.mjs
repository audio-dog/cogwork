// PROTOTYPE — throwaway. It opens each variant of the prototype "a Park and a shared problem in
// 'Needs you'" (WR-Q13 of wayfinder ticket #1767) in the built app, uses the actions of a Park and
// of a shared problem, and saves a picture of each place. Delete this file with the
// layout-prototype files.

import { expect, test } from "./cogwork.mjs";

// The router has a memory history, and the prototype reads its place from the hash of the window.
const open = (window, place) =>
  window.evaluate((hash) => {
    globalThis.location.hash = hash;
  }, place);

const settle = (window) => window.waitForTimeout(400);

const needsYouChip = (window) => window.getByRole("button", { name: /^Needs you/ }).first();

test("Each variant of Needs you shows a Park and a shared problem, and its actions work", async ({
  cogwork,
}) => {
  const { window, capture } = cogwork;
  const errors = [];
  window.on("pageerror", (error) => errors.push(error.message));
  window.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await open(window, "/layout-prototype?layout=D&needsYou=A");
  await needsYouChip(window).click();
  const flatPark = window.getByRole("button", { name: /^Welcome Banner Check.*The check is still red/ });
  await expect(flatPark).toBeVisible();
  await expect(window.getByRole("button", { name: /Claude is signed out.*5 wait/ })).toBeVisible();
  await flatPark.hover();
  await settle(window);
  await capture("A-needs-you");
  await flatPark.click();
  await settle(window);
  await capture("A-park-open");
  await window.getByRole("button", { name: "Runs", exact: true }).click();
  await window.mouse.move(1000, 600);
  await settle(window);
  await capture("A-runs");

  await open(window, "/layout-prototype?layout=D&needsYou=C");
  await needsYouChip(window).click();
  await settle(window);
  await capture("C-needs-you");
  await window.getByRole("button", { name: /^The check is still red/ }).click();
  await expect(window.getByRole("heading", { name: "The check is still red" })).toBeVisible();
  await expect(window.getByRole("row")).toHaveCount(4);
  await settle(window);
  await capture("C-cause-page");
  await window.getByRole("button", { name: /^Claude is signed out/ }).click();
  await expect(window.getByRole("heading", { name: "Claude is signed out" })).toBeVisible();
  await settle(window);
  await capture("C-problem-page");
  await window.getByRole("button", { name: "Runs", exact: true }).click();
  await settle(window);
  await capture("C-runs");

  await open(window, "/layout-prototype?layout=D&needsYou=B");
  await needsYouChip(window).click();
  await expect(window.getByText("Waiting for your answer")).toBeVisible();
  await settle(window);
  await capture("B-needs-you");
  await window.getByRole("button", { name: "Runs", exact: true }).click();
  await settle(window);
  await capture("B-runs");
  await needsYouChip(window).click();
  // The banner of the open thread also has "Try again". The first one is that of the group in the sidebar.
  await window.getByRole("button", { name: "Try again", exact: true }).first().click();
  await expect(window.getByText("The check is still red")).toHaveCount(0);
  await window.getByRole("button", { name: "Sign in" }).click();
  await expect(window.getByText("Claude is signed out")).toHaveCount(0);
  await settle(window);
  await capture("B-after-the-actions");

  expect(errors).toEqual([]);
});
