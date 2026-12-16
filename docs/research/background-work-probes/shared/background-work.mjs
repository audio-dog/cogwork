// PROTOTYPE, not for a pull request. The list of background work of one
// thread, and the function that computes the activity of the thread
// (HI-04, HI-11, HI-60, HI-61 of the Harness interaction decisions; PO-31,
// PO-40, PO-41 of the process owner decisions; TO-60, TO-A5 of the Tools
// decisions).
//
// The input is a list of recorded facts, oldest first. The function reads
// nothing else: no Harness event, no status of a `@tanstack/ai-harness`
// session, no clock.
//
// The facts:
//
//   turn.started        { turnId, wake? }        a turn runs. `wake`: no person started it.
//   turn.ended          { turnId, outcome }      `completed`, `failed`, `stopped`
//   request.opened      { requestId, kind }      `approval` or `question`: the agent waits for a person
//   request.closed      { requestId }
//   background.started  { id, kind, label? }     `subagent`, `command`, `monitor`, `thread`
//   background.marked   { id, mark }             `wait` ("I wait for this"), `needs-person`, `none`
//   background.reported { id }                   an item reports and continues (a Monitor)
//   background.ended    { id, outcome }          `completed`, `failed`, `stopped`
//   process.ended       { reason }               the Harness process of the thread is gone
//   wake.queued         { wakeId }               a report waits for the agent: a wake turn will start
//   wake.ended          { wakeId }               the wake turn started, or a Stop cancelled the wake
//
// A wake that waits holds the thread as `working`. Without it, the thread
// is `idle` for a moment between the end of an item that held it and the
// start of the wake turn, and a Run could end in that moment. The module
// records `wake.queued` BEFORE the `background.ended` of the item.
//
// A `thread` item is a thread that this thread waits for: a child thread
// (always), or a thread that the agent marked (TO-A5). It is not work of the
// Harness process, so `process.ended` does not end it.

/** The kinds of an item that always hold the thread (HI-61). */
const ALWAYS_HOLDS = new Set(["subagent", "thread"]);

/** The kinds that are work of the Harness process, and end with it (PO-31). */
const IN_PROCESS = new Set(["subagent", "command", "monitor"]);

/**
 * How an open item holds the thread: `working`, `waiting-for-person`, or
 * `undefined` when it does not hold it.
 */
function holdOf(item) {
  if (item.mark === "needs-person") return "waiting-for-person";
  if (ALWAYS_HOLDS.has(item.kind) || item.mark === "wait") return "working";
  return undefined;
}

/**
 * Fold the facts into the state of one thread.
 *
 * Returns:
 * - `activity`: `working`, `waiting-for-person` or `idle`.
 * - `turn`: the id of the turn that runs, or `undefined`.
 * - `requests`: the open requests.
 * - `background`: each item that runs, with `holds`.
 * - `wakes`: each report that waits for its wake turn.
 * - `lost`: each item that the last `process.ended` ended, with `held`
 *   (it held the thread at that time). A later `turn.started` clears the
 *   list: the note about the loss went with that turn (PO-41).
 * - `hasProcess`: `false` after `process.ended`, until work of the process
 *   comes again.
 */
export function threadState(facts) {
  let turn;
  const requests = new Map();
  const background = new Map();
  const wakes = new Set();
  let lost = [];
  let hasProcess = false;

  for (const fact of facts) {
    switch (fact.type) {
      case "turn.started":
        turn = fact.turnId;
        hasProcess = true;
        lost = [];
        break;
      case "turn.ended":
        if (turn === fact.turnId) turn = undefined;
        break;
      case "request.opened":
        requests.set(fact.requestId, { requestId: fact.requestId, kind: fact.kind });
        break;
      case "request.closed":
        requests.delete(fact.requestId);
        break;
      case "background.started":
        background.set(fact.id, {
          id: fact.id,
          kind: fact.kind,
          ...(fact.label === undefined ? {} : { label: fact.label }),
          mark: "none",
          reports: 0,
        });
        if (IN_PROCESS.has(fact.kind)) hasProcess = true;
        break;
      case "background.marked": {
        const item = background.get(fact.id);
        if (item) item.mark = fact.mark;
        break;
      }
      case "background.reported": {
        const item = background.get(fact.id);
        if (item) item.reports += 1;
        break;
      }
      case "background.ended":
        background.delete(fact.id);
        break;
      case "wake.queued":
        wakes.add(fact.wakeId);
        break;
      case "wake.ended":
        wakes.delete(fact.wakeId);
        break;
      case "process.ended": {
        hasProcess = false;
        // A turn and a request of the process end with it (PO-41).
        turn = undefined;
        requests.clear();
        lost = [];
        for (const item of [...background.values()]) {
          if (!IN_PROCESS.has(item.kind)) continue;
          background.delete(item.id);
          lost.push({ ...item, held: holdOf(item) !== undefined });
        }
        break;
      }
      default:
        throw new Error(`Unknown fact: ${JSON.stringify(fact)}`);
    }
  }

  const items = [...background.values()].map((item) => ({
    ...item,
    holds: holdOf(item) !== undefined,
  }));
  const needsPerson = requests.size > 0 || items.some((item) => holdOf(item) === "waiting-for-person");
  const works =
    turn !== undefined || wakes.size > 0 || items.some((item) => holdOf(item) === "working");

  return {
    // A person must act: this is first, also while a turn runs.
    activity: needsPerson ? "waiting-for-person" : works ? "working" : "idle",
    turn,
    requests: [...requests.values()],
    background: items,
    wakes: [...wakes],
    lost,
    hasProcess,
  };
}

/** The activity of a thread: `working`, `waiting-for-person` or `idle`. */
export const activityOf = (facts) => threadState(facts).activity;

/**
 * True when the process ended and took work that held the thread (PO-41):
 * a chat thread then continues with no action of a person (HI-06).
 */
export const lostHeldWork = (facts) => threadState(facts).lost.some((item) => item.held);

/** A recorder for a driver: it keeps the facts and prints the activity. */
export function factLog(log = () => {}) {
  const facts = [];
  let last;
  return {
    facts,
    record(fact) {
      facts.push({ ...fact, at: Date.now() });
      const state = threadState(facts);
      const { type, at: _at, ...rest } = fact;
      log(
        `FACT ${type} ${JSON.stringify(rest)} -> ${state.activity}` +
          (state.activity === last ? "" : " (changed)"),
      );
      last = state.activity;
      return state;
    },
    state: () => threadState(facts),
  };
}
