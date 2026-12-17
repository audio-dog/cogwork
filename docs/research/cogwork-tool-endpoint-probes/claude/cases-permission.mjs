// PROTOTYPE, not for a pull request. The case C7: in each Permission mode that ADR 0052 maps to
// Claude Code, and in plan mode, an allow rule for `mcp__cogwork` stops the approval request for a
// Cogwork Tool. One Tool only reads, one sets a state, and one is destructive and open-world.
//
// The host way uses `mcp_call` with `check_permissions`: Claude Code then decides the call as it
// decides a call of the model (the permission rules and the Permission mode). One difference is in
// the types of the SDK: in plan mode, Claude Code refuses a host call that must ask, and it sends
// no approval request for it.
import { agent, logRecords, name, recordsOf, skipAgentPart } from "./case-parts.mjs";
import { cogworkRule, startClaude } from "./claude-process.mjs";
import { check, fact, log } from "./probe-setup.mjs";

const three = [
  ["thread-read", { thread: "t-7" }],
  ["thread-mark", { mark: "wait" }],
  ["outside-write", { text: "hi" }],
];
/** Each Tool of the grant: four that only read, and three that do not. */
const each = [
  ["thread-read", { thread: "t-7" }],
  ["thread-attachment", { attachment: "a-7" }],
  ["wait-seconds", { seconds: 0 }],
  ["fail-with-retry", {}],
  ["thread-mark", { mark: "wait" }],
  ["thread-start", { prompt: "seven" }],
  ["outside-write", { text: "hi" }],
];
const readOnly = ["thread-read", "thread-attachment", "wait-seconds", "fail-with-retry"];
const notReadOnly = each.flatMap(([tool]) => (readOnly.includes(tool) ? [] : [tool]));
const toolNames = three.map(([tool]) => tool);
const short = (text) => (text.length > 260 ? `${text.slice(0, 260)}…` : text);

/** One process in one mode. It makes the calls, and it reports what ran and what asked. */
async function runMode(
  daemon,
  { label, permissionMode, allowedTools, answer = "deny", calls = three, entry, allowHook },
) {
  const thread = `c7-${label}`;
  const claude = await startClaude({
    label: thread,
    daemon,
    thread,
    permissionMode,
    allowedTools,
    answer,
    entry,
    allowHook,
  });
  await claude.waitConnected();
  const outcomes = {};
  if (agent.ready) {
    const turn = await claude.turn(
      `This is a test of the tools of cogwork. Each of these calls is permitted in this mode, also in plan mode. Call these tools in this sequence, one at a time: ${calls.map(([tool, input], index) => `${index + 1}. ${name(tool)} with the input ${JSON.stringify(input)}`).join(". ")}. If a call fails, continue with the next call. Then reply with exactly: DONE.`,
    );
    for (const [tool] of calls) {
      const use = turn.toolUses.find((item) => item.name === name(tool));
      const result = use && turn.toolResults.find((item) => item.tool_use_id === use.id);
      outcomes[tool] = !use
        ? "the agent did not call it"
        : result?.is_error
          ? `error: ${short(JSON.stringify(result.content))}`
          : "ok";
    }
    outcomes.said = turn.text;
  } else {
    for (const [tool, input] of calls) {
      const call = await claude.hostCall(name(tool), input, { check_permissions: true });
      outcomes[tool] = call.ok ? "ok" : `error: ${short(call.error)}`;
    }
    // The account refuses this turn, but its init frame names the Permission mode of the process.
    await claude.turn("Reply with exactly: PONG");
  }
  const records = await recordsOf(daemon, thread);
  const row = {
    label,
    permissionMode,
    modeInTheInitFrame: claude.init?.permissionMode,
    allowedTools,
    ...(entry ? { entry } : {}),
    approvalRequests: claude.approvals.map((request) => request.toolName),
    ...(allowHook ? { hookCalls: claude.hookCalls } : {}),
    ran: records.filter((record) => record.handling === "ran").map((record) => record.tool),
    outcomes,
  };
  log(`MODE ${JSON.stringify(row)}`);
  await claude.close();
  return row;
}

async function permission(daemon) {
  const modes = [
    ["Supervised", "default"],
    ["Auto-accept edits", "acceptEdits"],
    ["Auto", "auto"],
    ["Full access", "bypassPermissions"],
  ];
  const always = each.map(([tool]) => ({ name: tool, permission_policy: "always_allow" }));
  const [[planRule, ...withRule], controls, plans, noRule] = await Promise.all([
    Promise.all(
      [["plan mode", "plan"], ...modes].map(([, permissionMode]) =>
        runMode(daemon, { label: `${permissionMode}-rule`, permissionMode, allowedTools: [cogworkRule] }),
      ),
    ),
    Promise.all([
      // The control: no allow rule. The driver answers each request with "allow", then with "deny".
      runMode(daemon, {
        label: "default-no-rule",
        permissionMode: "default",
        allowedTools: [],
        answer: "allow",
      }),
      runMode(daemon, { label: "default-no-rule-deny", permissionMode: "default", allowedTools: [] }),
      // Other spellings of the rule.
      runMode(daemon, {
        label: "default-star-rule",
        permissionMode: "default",
        allowedTools: ["mcp__cogwork__*"],
      }),
      runMode(daemon, {
        label: "default-one-tool-rule",
        permissionMode: "default",
        allowedTools: [name("thread-read")],
      }),
    ]),
    Promise.all([
      // Plan mode: each Tool, then two more ways to permit a Tool that does not only read.
      runMode(daemon, {
        label: "plan-each-tool",
        permissionMode: "plan",
        allowedTools: [cogworkRule],
        calls: each,
        answer: "allow",
      }),
      runMode(daemon, {
        label: "plan-rule-for-each-tool",
        permissionMode: "plan",
        allowedTools: each.map(([tool]) => name(tool)),
        answer: "allow",
      }),
      runMode(daemon, {
        label: "plan-entry-always-allow",
        permissionMode: "plan",
        allowedTools: [cogworkRule],
        entry: { tools: always },
        answer: "allow",
      }),
      // A PreToolUse hook of the adapter that answers "allow" for each Tool of cogwork.
      runMode(daemon, {
        label: "plan-hook-allow",
        permissionMode: "plan",
        allowedTools: [cogworkRule],
        calls: each,
        allowHook: true,
      }),
      runMode(daemon, {
        label: "plan-hook-allow-no-rule",
        permissionMode: "plan",
        allowedTools: [],
        calls: each,
        allowHook: true,
      }),
    ]),
    // The other three Permission modes with no allow rule. The driver answers "allow".
    Promise.all(
      modes.slice(1).map(([, permissionMode]) =>
        runMode(daemon, {
          label: `${permissionMode}-no-rule`,
          permissionMode,
          allowedTools: [],
          answer: "allow",
        }),
      ),
    ),
  ]);

  for (const [index, [modeName, permissionMode]] of modes.entries()) {
    const row = withRule[index];
    check(
      `${modeName} (${permissionMode}) with the rule ${cogworkRule}: no approval request, and the three Tools ran`,
      row.approvalRequests.length === 0 && toolNames.every((tool) => row.ran.includes(tool)),
      { approvalRequests: row.approvalRequests, ran: row.ran },
    );
    check(
      `${modeName}: the process is in the mode ${permissionMode}`,
      row.modeInTheInitFrame === permissionMode,
    );
  }
  check(
    `plan mode (plan) with the rule ${cogworkRule}: the Tool that only reads ran with no approval request`,
    planRule.ran.includes("thread-read") && !planRule.approvalRequests.includes(name("thread-read")),
    { approvalRequests: planRule.approvalRequests, ran: planRule.ran },
  );
  check("plan mode: the process is in the mode plan", planRule.modeInTheInitFrame === "plan");
  const [allowed, denied, star, oneTool] = controls;
  check(
    "the control (default, no allow rule): an approval request came for each Tool, also for the Tool that only reads",
    toolNames.every((tool) => allowed.approvalRequests.includes(name(tool))) &&
      toolNames.every((tool) => allowed.ran.includes(tool)),
    { approvalRequests: allowed.approvalRequests, ran: allowed.ran },
  );
  check(
    "the control with the answer deny: no Tool ran",
    denied.approvalRequests.length > 0 && denied.ran.length === 0,
    {
      approvalRequests: denied.approvalRequests,
      ran: denied.ran,
    },
  );
  check(
    "the rule mcp__cogwork__* works as the rule mcp__cogwork",
    star.approvalRequests.length === 0 && toolNames.every((tool) => star.ran.includes(tool)),
    { approvalRequests: star.approvalRequests, ran: star.ran },
  );
  check(
    "a rule for one Tool permits that Tool only",
    oneTool.ran.includes("thread-read") &&
      !oneTool.approvalRequests.includes(name("thread-read")) &&
      oneTool.approvalRequests.includes(name("outside-write")),
    { approvalRequests: oneTool.approvalRequests, ran: oneTool.ran },
  );

  for (const row of noRule) {
    fact(`${row.permissionMode} with no allow rule`, {
      approvalRequests: row.approvalRequests,
      ran: row.ran,
      outcomes: row.outcomes,
    });
  }

  const [editsNoRule, , fullNoRule] = noRule;
  check(
    "Auto-accept edits with no allow rule: an approval request came for each Tool, as in Supervised",
    toolNames.every((tool) => editsNoRule.approvalRequests.includes(name(tool))),
    editsNoRule.approvalRequests,
  );
  check(
    "Full access with no allow rule: no approval request, and the three Tools ran",
    fullNoRule.approvalRequests.length === 0 && toolNames.every((tool) => fullNoRule.ran.includes(tool)),
    { approvalRequests: fullNoRule.approvalRequests, ran: fullNoRule.ran },
  );

  const [planEach, planEachRule, planPolicy, planHook, planHookNoRule] = plans;
  fact("plan mode with the rule mcp__cogwork: the Tools that ran", planEach.ran);
  fact("plan mode with the rule mcp__cogwork: the approval requests", planEach.approvalRequests);
  check(
    "plan mode: each Tool that only reads ran (readOnlyHint: true)",
    readOnly.every((tool) => planEach.ran.includes(tool)),
    planEach.ran,
  );
  fact("plan mode with the rule mcp__cogwork: each Tool that does not only read (readOnlyHint: false)", {
    ran: notReadOnly.filter((tool) => planEach.ran.includes(tool)),
    outcomes: Object.fromEntries(notReadOnly.map((tool) => [tool, planEach.outcomes[tool]])),
  });
  // In plan mode a Tool that does not only read must ask. A host call cannot ask, so Claude Code
  // refuses it (`check_permissions` in `sdk.d.ts`). An agent call gives an approval request.
  const planRows = [planRule, ...plans];
  if (!agent.ready) {
    check(
      "plan mode (host call): Claude Code refused each Tool that does not only read; a rule for each Tool, the entry key and the hook did not change that",
      planRows.every((row) => notReadOnly.every((tool) => !row.ran.includes(tool))),
      Object.fromEntries(planRows.map((row) => [row.label, row.ran])),
    );
  } else {
    const asked = (row) =>
      notReadOnly
        .filter((tool) => tool in row.outcomes)
        .every((tool) => row.approvalRequests.includes(name(tool)));
    check(
      "plan mode (agent call): an approval request came for each Tool that does not only read; a rule for each Tool, the entry key and the hook did not stop it",
      planRows.every(asked),
      Object.fromEntries(planRows.map((row) => [row.label, row.approvalRequests])),
    );
    check(
      "plan mode (agent call): with the answer allow each such Tool ran, and with the answer deny no such Tool ran",
      notReadOnly.every((tool) => planEach.ran.includes(tool)) &&
        notReadOnly.every((tool) => !planRule.ran.includes(tool)),
      { allow: planEach.ran, deny: planRule.ran, denyOutcomes: planRule.outcomes },
    );
  }
  fact("plan mode with one rule for each Tool: the Tools that ran", planEachRule.ran);
  fact(
    "plan mode with `tools: [{ permission_policy: always_allow }]` in the entry: the Tools that ran",
    planPolicy.ran,
  );
  fact("plan mode with the rule and a PreToolUse hook that answers allow", {
    ran: planHook.ran,
    hookCalls: planHook.hookCalls,
    approvalRequests: planHook.approvalRequests,
  });
  fact("plan mode with no rule and a PreToolUse hook that answers allow", {
    ran: planHookNoRule.ran,
    hookCalls: planHookNoRule.hookCalls,
    approvalRequests: planHookNoRule.approvalRequests,
    outcomes: planHookNoRule.outcomes,
  });
  logRecords((await daemon.control.records()).filter((record) => record.thread.startsWith("c7-")));
  if (!agent.ready) {
    skipAgentPart(
      "no call of the model ran in a mode; each row is a host call with check_permissions, which Claude Code decides as a call of the model",
    );
  }
}

export const permissionCases = { C7: permission };
