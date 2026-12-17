import { expect, test } from "./cogwork.mjs";
import { openChatHome, openThread, slowReply, startThread } from "./thread-prototype.mjs";

test("A window that a person reloads during a turn shows the turn again and follows it to its end", async ({
  cogwork,
}) => {
  test.setTimeout(120_000);
  const { window } = cogwork;
  await openChatHome(window);
  await startThread(window, "SLOW-REPLY");
  await expect(window.getByText(/turn 1: w01 .*w04/u)).toBeVisible();

  await window.reload();
  await openChatHome(window);
  await openThread(window, "SLOW-REPLY");

  await expect(window.getByText(/turn 1: w01 .*w1\d/u)).toBeVisible();
  await expect(window.getByText(slowReply, { exact: true })).toHaveCount(0);
  await cogwork.capture("after-the-reload");
  await expect(window.getByText(slowReply, { exact: true })).toHaveCount(1, { timeout: 30_000 });
  await expect(window.getByText(/w01/u)).toHaveCount(1);
});
