import { expect, test } from "./cogwork.mjs";
import { openChatHome, openSecondWindow, openThread, slowReply, startThread } from "./thread-prototype.mjs";

test("A message that a second window sends shows live in the first window", async ({ cogwork }) => {
  test.setTimeout(120_000);
  const { window, app } = cogwork;
  await openChatHome(window);
  await startThread(window, "The first message");
  await expect(window.getByText("turn 1: heard=The first message")).toBeVisible();

  const second = await openSecondWindow(app);
  await openChatHome(second);
  await openThread(second, "The first message");
  await expect(second.getByText("turn 1: heard=The first message")).toBeVisible();
  await second.getByRole("textbox", { name: /^Message/u }).fill("SLOW-REPLY");
  await second.getByRole("button", { name: "Submit message" }).click();

  await expect(window.getByText("SLOW-REPLY", { exact: true })).toBeVisible();
  await expect(window.getByText(/turn 1: w01 .*w05/u)).toBeVisible();
  await expect(window.getByText(slowReply, { exact: true })).toHaveCount(0);
  await cogwork.capture("first-window-during-the-turn");
  await expect(window.getByText(slowReply, { exact: true })).toHaveCount(1, { timeout: 30_000 });
  await expect(second.getByText(slowReply, { exact: true })).toHaveCount(1);
});
