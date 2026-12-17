import { expect, test } from "./cogwork.mjs";
import { openChatHome, openThread, startThread } from "./thread-prototype.mjs";

const messages = Array.from({ length: 12 }, (_, index) => `message ${String(index + 1).padStart(2, "0")}`);

test("A thread opens with its last ten turns, and gives the earlier turns on request", async ({
  cogwork,
}) => {
  test.setTimeout(180_000);
  const { window } = cogwork;
  const [first, ...later] = messages;
  await openChatHome(window);
  await startThread(window, first);
  await expect(window.getByText(`turn 1: heard=${first}`, { exact: true })).toBeVisible();
  for (const message of later) {
    await window.getByRole("textbox", { name: /^Message/u }).fill(message);
    await window.getByRole("button", { name: "Submit message" }).click();
    await expect(window.getByText(message, { exact: true })).toBeVisible();
    await expect(window.getByRole("button", { name: "Stop generation" })).toHaveCount(0);
  }

  await window.reload();
  await openChatHome(window);
  const clicked = Date.now();
  await openThread(window, first);
  await expect(window.getByText("message 12", { exact: true })).toBeVisible();
  test.info().annotations.push({ type: "open-to-last-turn-ms", description: `${Date.now() - clicked}` });
  console.log(`open-to-last-turn-ms ${Date.now() - clicked}`);

  const timeline = window.getByRole("region", { name: "Messages" });
  await expect(timeline.getByText("message 03", { exact: true })).toBeVisible();
  await expect(timeline.getByText("message 02", { exact: true })).toHaveCount(0);
  await cogwork.capture("last-ten-turns");
  await window.getByRole("button", { name: "Load earlier turns" }).click();
  await expect(timeline.getByText("message 01", { exact: true })).toBeVisible();
  await expect(timeline.getByText("message 02", { exact: true })).toBeVisible();
  await expect(timeline.getByText("turn 1: heard=message 01", { exact: true })).toBeVisible();
  await expect(window.getByRole("button", { name: "Load earlier turns" })).toHaveCount(0);
  await expect(timeline.getByText("message 12", { exact: true })).toHaveCount(1);
});
