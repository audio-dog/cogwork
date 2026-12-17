import { expect, test } from "./cogwork.mjs";
import { killDaemon, openChatHome, slowReply, startThread } from "./thread-prototype.mjs";

test("A reply that streams when the daemon stops shows in full, one time, after the daemon starts again", async ({
  cogwork,
}) => {
  test.setTimeout(120_000);
  const { window, dataFolder } = cogwork;
  await openChatHome(window);
  await startThread(window, "SLOW-REPLY");
  await expect(window.getByText(/turn 1: w01 .*w08/u)).toBeVisible();
  await cogwork.capture("before-the-stop");

  const stopped = await killDaemon(dataFolder);
  expect(stopped.length).toBeGreaterThan(0);

  await expect(window.getByText(slowReply, { exact: true })).toHaveCount(1, { timeout: 90_000 });
  await expect(window.getByText(/w01/u)).toHaveCount(1);
  await cogwork.capture("after-the-restart");
});
