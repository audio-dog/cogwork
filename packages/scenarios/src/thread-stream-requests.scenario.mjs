import { expect, test } from "./cogwork.mjs";
import { openChatHome, startThread } from "./thread-prototype.mjs";

test("An approval request and an agent question open in the thread, and the answer of the person reaches the agent", async ({
  cogwork,
}) => {
  test.setTimeout(120_000);
  const { window } = cogwork;
  await openChatHome(window);
  await startThread(window, "APPROVAL");
  const approval = window.getByRole("region", { name: "Command approval" });
  await expect(approval.getByText("Approve Bash: rm -rf build")).toBeVisible();
  await cogwork.capture("approval-request");
  await approval.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(window.getByText("turn 1: permit=allow")).toBeVisible();

  await window.getByRole("textbox", { name: /^Message/u }).fill("QUESTION");
  await window.getByRole("button", { name: "Submit message" }).click();
  await window.getByRole("radio", { name: /^blue/u }).click();
  await cogwork.capture("agent-question");
  await window.getByRole("button", { name: "Submit answer" }).click();
  await expect(window.getByText('turn 1: answers={"Which colour?":"blue"}')).toBeVisible();
});
