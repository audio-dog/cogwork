import { writeFile } from "node:fs/promises";

import { expect, test } from "./cogwork.mjs";
import { openChatHome, startThread } from "./thread-prototype.mjs";

// A red PNG of one pixel.
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==",
  "base64",
);

test("An image that a person attaches shows in the thread, from the reference in the log", async ({
  cogwork,
}) => {
  test.setTimeout(120_000);
  const { window } = cogwork;
  const file = test.info().outputPath("red-pixel.png");
  await writeFile(file, png);
  await openChatHome(window);
  await startThread(window, "The first message");
  await expect(window.getByText("turn 1: heard=The first message")).toBeVisible();

  await window.locator('input[type="file"]').setInputFiles(file);
  await window.getByRole("textbox", { name: /^Message/u }).fill("Look at this picture");
  await window.getByRole("button", { name: "Submit message" }).click();

  const timeline = window.getByRole("region", { name: "Messages" });
  await expect(timeline.getByText("Look at this picture", { exact: true })).toBeVisible();
  const image = timeline.getByRole("img", { name: /red-pixel|attachment|image/iu }).first();
  await expect(image).toBeVisible();
  expect(await image.evaluate((element) => element.naturalWidth)).toBe(1);
  await cogwork.capture("image-in-the-thread");
});
