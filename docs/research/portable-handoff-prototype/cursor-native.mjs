// PROTOTYPE for cogwork issue 1744. Case 10 on Cursor: a native conversation that the store does not have.
//   node cursor-native.mjs
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { join } from "node:path";

import { promptWithHandoff } from "./handoff.mjs";
import { makeThread, newFolder, open, runCases, short, workFolder } from "./lib.mjs";

const BUILD = "7731";

async function lostConversation() {
  const cwd = workFolder("10-cursor");
  const storeDir = join(newFolder("10-cursor-store"), "store");
  const thread = makeThread("thread-10-cursor");
  const first = await open("cursor", { label: "10-cursor.first", cwd, storeDir });
  const message = `Two facts of this project: its codename is HELIOTROPE-47, and its build number is ${BUILD}. Reply with OK only.`;
  const turn = await first.turn(message);
  thread.add(first, message, turn);
  const native = first.native;
  await first.close();

  const steps = {};
  // A control: the resume passes while the store has the agent.
  const control = await open("cursor", { label: "10-cursor.control", cwd, storeDir, native });
  steps.resumeWithTheStore = control.openError ?? "no error";
  await control.close();

  // The store of the native conversation is gone.
  rmSync(storeDir, { recursive: true, force: true });
  const lost = await open("cursor", { label: "10-cursor.lost", cwd, storeDir, native });
  steps.resumeAfterTheStoreIsRemoved = lost.openError ?? "no error";
  if (!lost.openError) {
    // The resume gave an agent. Find out if it has the conversation.
    const answer = await lost.turn(
      "What is the build number of this project? If you do not know it, reply with UNKNOWN only.",
    );
    steps.turnOnTheResumedAgent = {
      text: short(answer.text),
      error: answer.error,
      knowsFact: answer.text.includes(BUILD),
    };
    await lost.close();
  }
  const unknown = await open("cursor", {
    label: "10-cursor.unknown-id",
    cwd,
    storeDir: join(newFolder("10-cursor-store-2"), "store"),
    native: `agent-${randomUUID()}`,
  });
  steps.resumeOfUnknownId = unknown.openError ?? "no error";
  await unknown.close();
  const cloud = await open("cursor", {
    label: "10-cursor.unknown-cloud-id",
    cwd,
    native: `bc-${randomUUID()}`,
  });
  steps.resumeOfUnknownCloudId = cloud.openError ?? "no error";
  await cloud.close();

  // The turn continues in a new Session, with a handoff (PH-03, PH-10).
  const recovered = await open("cursor", { label: "10-cursor.recovered", cwd });
  const question = "What is the build number of this project? Reply with the number only.";
  const handoff = promptWithHandoff({ thread, items: thread.items, cause: "recovery", message: question });
  const answer = await recovered.turn(handoff.prompt);
  await recovered.close();
  steps.recovery = {
    newNative: recovered.native !== native,
    knowsFact: answer.text.includes(BUILD),
    text: short(answer.text),
    error: answer.error,
  };
  return {
    pass: steps.recovery.knowsFact,
    note: `resume after the store is removed: ${JSON.stringify(steps.resumeAfterTheStoreIsRemoved).slice(0, 160)}; the new Session knows the fact: ${steps.recovery.knowsFact}`,
    native,
    steps,
  };
}

await runCases("cursor-native", { "10-cursor-lost": lostConversation });
process.exit(0);
