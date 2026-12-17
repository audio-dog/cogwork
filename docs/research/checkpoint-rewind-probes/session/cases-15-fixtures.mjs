// PROTOTYPE, not for a pull request. Case 15: the scripted Harness, the three turns, and the
// print functions that the drivers of case 15 share.
import {
  defineHarness,
  describeEvent,
  describeRow,
  log,
  scriptedExternalAdapter,
  shapeOfModelMessages,
  shapeOfUIMessages,
} from "./probe-setup.mjs";

export const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
/** `[role, id, text]` of the transcript, and of the fold: the two must be equal. */
export const transcriptShape = async (source) =>
  shapeOfModelMessages(await source.transcript()).map(([role, id, text]) => [role, id, text]);
/**
 * The messages of the fold, with no `activity` message. The sandbox middleware
 * of the real Claude probe adds one such message for each turn. It is not a
 * message of the transcript.
 */
export const foldShape = (fold) =>
  shapeOfUIMessages(fold.messages().filter((message) => message.role !== "activity"));

export const PROMPTS = [
  "Remember fact A: apple.",
  "Remember fact B: banana.",
  "Say ok.",
  "Which facts do you know?",
];
/** The reply of the scripted "CLI": it says what conversation the adapter got. */
export function scriptedReply(options, call) {
  const replies = ["Noted. Fact A is apple.", "Noted. Fact B is banana.", "Ok."];
  const got = options.messages.map((message) => message.role[0]).join("");
  return {
    text: replies[call] ?? `Reply ${call + 1}. The adapter got ${options.messages.length} messages (${got}).`,
  };
}

export function threeTurnHarness(name, calls, turn = scriptedReply) {
  return defineHarness({ name, adapter: scriptedExternalAdapter(turn, calls) });
}

export async function threeTurns(session) {
  for (const prompt of PROMPTS.slice(0, 3)) await session.send(prompt);
  await session.whenIdle();
}

export function printRows(title, rows) {
  log(`${title}: ${rows.length} rows`);
  for (const row of rows) log(`  ${describeRow(row)}`);
}
export function printEvents(title, entries) {
  log(`${title}: ${entries.length} events`);
  for (const entry of entries) log(`  ${describeEvent(entry)}`);
}

// ---------------------------------------------------------------------------
// 15-main: three turns, a revert to the end of turn 1, a fourth turn, a restart.
// ---------------------------------------------------------------------------
