// PROTOTYPE. Run: `node --test shared/`.
import assert from "node:assert/strict";
import { test } from "node:test";

import { activityOf, lostHeldWork, threadState } from "./background-work.mjs";

const turn = (turnId, extra) => ({ type: "turn.started", turnId, ...extra });
const turnEnd = (turnId, outcome = "completed") => ({
  type: "turn.ended",
  turnId,
  outcome,
});
const start = (id, kind) => ({ type: "background.started", id, kind });
const mark = (id, value) => ({ type: "background.marked", id, mark: value });
const end = (id, outcome = "completed") => ({
  type: "background.ended",
  id,
  outcome,
});
const processEnd = { type: "process.ended", reason: "exit" };

test("a thread with no fact is idle", () => {
  assert.equal(activityOf([]), "idle");
});

test("a turn makes the thread working until it ends", () => {
  assert.equal(activityOf([turn("t1")]), "working");
  assert.equal(activityOf([turn("t1"), turnEnd("t1")]), "idle");
});

test("a Subagent holds the thread after the turn, with no mark", () => {
  const facts = [turn("t1"), start("a", "subagent"), turnEnd("t1")];
  assert.equal(activityOf(facts), "working");
  assert.equal(activityOf([...facts, end("a")]), "idle");
});

test("a command with no mark does not hold the thread", () => {
  const facts = [turn("t1"), start("c", "command"), turnEnd("t1")];
  assert.equal(activityOf(facts), "idle");
  // It is still in the list, so a person can stop it.
  assert.deepEqual(
    threadState(facts).background.map(({ id, holds }) => ({ id, holds })),
    [{ id: "c", holds: false }],
  );
});

test("a marked command holds the thread until it ends", () => {
  const facts = [turn("t1"), start("c", "command"), mark("c", "wait"), turnEnd("t1")];
  assert.equal(activityOf(facts), "working");
  assert.equal(activityOf([...facts, end("c")]), "idle");
});

test("a Monitor that reports continues to hold the thread", () => {
  const facts = [
    turn("t1"),
    start("m", "monitor"),
    mark("m", "wait"),
    turnEnd("t1"),
    { type: "background.reported", id: "m" },
    turn("t2", { wake: true }),
    turnEnd("t2"),
  ];
  assert.equal(activityOf(facts), "working");
  assert.equal(threadState(facts).background[0].reports, 1);
});

test("the mark `needs-person` makes the thread wait for a person", () => {
  const facts = [turn("t1"), start("c", "command"), mark("c", "needs-person"), turnEnd("t1")];
  assert.equal(activityOf(facts), "waiting-for-person");
});

test("a mark can be removed", () => {
  const facts = [turn("t1"), start("c", "command"), mark("c", "wait"), turnEnd("t1"), mark("c", "none")];
  assert.equal(activityOf(facts), "idle");
});

test("an open request is first, also while a turn runs", () => {
  const opened = { type: "request.opened", requestId: "r", kind: "approval" };
  assert.equal(activityOf([turn("t1"), opened]), "waiting-for-person");
  assert.equal(activityOf([turn("t1"), opened, { type: "request.closed", requestId: "r" }]), "working");
});

test("a request when no turn runs makes the thread wait for a person", () => {
  const facts = [
    turn("t1"),
    start("a", "subagent"),
    turnEnd("t1"),
    { type: "request.opened", requestId: "r", kind: "approval" },
  ];
  assert.equal(activityOf(facts), "waiting-for-person");
});

test("a wake turn is a turn: the thread is working", () => {
  const facts = [
    turn("t1"),
    start("c", "command"),
    mark("c", "wait"),
    turnEnd("t1"),
    end("c"),
    turn("t2", { wake: true }),
  ];
  assert.equal(activityOf(facts), "working");
  assert.equal(activityOf([...facts, turnEnd("t2")]), "idle");
});

test("a wake that waits holds the thread between the end of the item and the wake turn", () => {
  const facts = [
    turn("t1"),
    start("c", "command"),
    mark("c", "wait"),
    turnEnd("t1"),
    { type: "wake.queued", wakeId: "c" },
    end("c"),
  ];
  // No moment is idle: a Run does not end here.
  assert.equal(activityOf(facts), "working");
  const started = [...facts, turn("t2", { wake: true }), { type: "wake.ended", wakeId: "c" }];
  assert.equal(activityOf(started), "working");
  assert.equal(activityOf([...started, turnEnd("t2")]), "idle");
});

test("a wake that a Stop cancels does not hold the thread", () => {
  const facts = [
    turn("t1"),
    turnEnd("t1"),
    { type: "wake.queued", wakeId: "w" },
    { type: "wake.ended", wakeId: "w" },
  ];
  assert.equal(activityOf(facts), "idle");
});

test("a Stop ends the turn and each item: the thread is idle", () => {
  const facts = [
    turn("t1"),
    start("a", "subagent"),
    start("c", "command"),
    mark("c", "wait"),
    turnEnd("t1", "stopped"),
    end("a", "stopped"),
    end("c", "stopped"),
  ];
  assert.equal(activityOf(facts), "idle");
});

test("the end of the process ends the work of the process, and names what held", () => {
  const facts = [turn("t1"), start("a", "subagent"), start("c", "command"), turnEnd("t1"), processEnd];
  const state = threadState(facts);
  assert.equal(state.activity, "idle");
  assert.equal(state.hasProcess, false);
  assert.deepEqual(
    state.lost.map(({ id, held }) => ({ id, held })),
    [
      { id: "a", held: true },
      { id: "c", held: false },
    ],
  );
  assert.equal(lostHeldWork(facts), true);
});

test("a lost command with no mark is not lost held work", () => {
  const facts = [turn("t1"), start("c", "command"), turnEnd("t1"), processEnd];
  assert.equal(lostHeldWork(facts), false);
  assert.equal(threadState(facts).lost.length, 1);
});

test("the end of the process ends its turn and its requests", () => {
  const facts = [turn("t1"), { type: "request.opened", requestId: "r", kind: "question" }, processEnd];
  const state = threadState(facts);
  assert.equal(state.activity, "idle");
  assert.equal(state.turn, undefined);
  assert.deepEqual(state.requests, []);
});

test("the next turn clears the list of lost work", () => {
  const facts = [turn("t1"), start("a", "subagent"), turnEnd("t1"), processEnd, turn("t2")];
  assert.deepEqual(threadState(facts).lost, []);
  assert.equal(threadState(facts).hasProcess, true);
});

test("a child thread holds its parent, and does not end with the process of the parent", () => {
  const facts = [turn("t1"), start("child", "thread"), turnEnd("t1"), processEnd];
  const state = threadState(facts);
  assert.equal(state.activity, "working");
  assert.deepEqual(state.lost, []);
  assert.equal(activityOf([...facts, end("child")]), "idle");
});

test("a fact of a different kind is an error", () => {
  assert.throws(() => activityOf([{ type: "turn.paused" }]), /Unknown fact/);
});
