// PROTOTYPE, not for a pull request. The requests of the server in one turn:
// the agent waits for a person (an approval, a question, an MCP elicitation).
// A part of the probe adapter `codex-probe-adapter.mjs`.

import { isRecord } from "./codex-connection.mjs";

/** The result of a request that rejected: the turn stopped. */
const STOPPED = Symbol("stopped");

/**
 * The answer shape of an approval. `scope` carries what Codex offers and
 * the contract has no field for: `acceptForSession`.
 */
function approvalSchema(availableDecisions) {
  const canSession = !Array.isArray(availableDecisions) || availableDecisions.includes("acceptForSession");
  return {
    type: "object",
    properties: {
      approved: { type: "boolean" },
      ...(canSession
        ? {
            scope: {
              type: "string",
              enum: ["once", "session"],
              description: "session: also approve the same action later.",
            },
          }
        : {}),
    },
    required: ["approved"],
  };
}

/** The Codex decision for the answer of a person. No answer: `decline`. */
function decisionOf(answer, availableDecisions) {
  if (!isRecord(answer) || answer.approved !== true) return "decline";
  const canSession = !Array.isArray(availableDecisions) || availableDecisions.includes("acceptForSession");
  return answer.scope === "session" && canSession ? "acceptForSession" : "accept";
}

/**
 * The answer shape of `item/tool/requestUserInput`: one property for each
 * question, by the question id. The option labels are an `enum` when Codex
 * takes no other text (`isOther: false`), else `examples`.
 */
function questionSchema(questions) {
  return {
    type: "object",
    properties: Object.fromEntries(
      questions.map((question) => {
        const labels = (question.options ?? []).map((option) => option.label);
        return [
          question.id,
          {
            type: "string",
            title: question.header,
            description: question.question,
            ...(labels.length > 0 ? (question.isOther ? { examples: labels } : { enum: labels }) : {}),
            ...(question.isSecret ? { writeOnly: true } : {}),
          },
        ];
      }),
    ),
    required: questions.map((question) => question.id),
  };
}

/** The handler of the server requests of the turn `thisTurn`. */
export function turnRequests(thisTurn) {
  const { config, liveTurn, signal } = thisTurn;

  // --- A request of the server: the agent waits for a person ---
  const onServerRequest = async ({ id, method, params }) => {
    // Which thread asks: the thread of the session, or a Subagent thread.
    config.onServerRequest?.({
      method,
      threadId: params?.threadId,
      ofThread: params?.threadId === thisTurn.codexThreadId ? "session" : "other",
      turnId: params?.turnId ?? null,
      duringTurn: true,
    });
    // `STOPPED`: the request rejected. The turn stopped, or the signal aborted.
    const ask = async (request) => {
      try {
        return await liveTurn.request({
          ...request,
          ...(signal ? { signal } : {}),
        });
      } catch {
        return STOPPED;
      }
    };
    if (method === "item/commandExecution/requestApproval" || method === "item/fileChange/requestApproval") {
      // Without a live turn: decline at once, as a headless run does.
      if (!liveTurn) return thisTurn.connection.respond(id, { decision: "decline" });
      const what =
        method === "item/commandExecution/requestApproval"
          ? `Approve command: ${params.command ?? "(no command)"}`
          : `Approve file change${params.grantRoot ? ` under ${params.grantRoot}` : ""}`;
      const answer = await ask({
        kind: "approval",
        message: params.reason ? `${what}\n${params.reason}` : what,
        schema: approvalSchema(config.forceSessionDecision ? null : params.availableDecisions),
      });
      // The turn stopped during the wait: `cancel` ends the action.
      // `forceSessionDecision`: send `acceptForSession` also when Codex
      // does not list it in `availableDecisions`.
      return thisTurn.connection.respond(id, {
        decision:
          answer === STOPPED
            ? "cancel"
            : decisionOf(answer, config.forceSessionDecision ? null : params.availableDecisions),
      });
    }
    if (method === "item/permissions/requestApproval") {
      const answer = liveTurn
        ? await ask({
            kind: "approval",
            message: `Approve permissions: ${JSON.stringify(params.permissions)}${params.reason ? `\n${params.reason}` : ""}`,
            schema: approvalSchema(null),
          })
        : undefined;
      const approved = isRecord(answer) && answer.approved === true;
      return thisTurn.connection.respond(id, {
        // The granted part of the requested profile: all of it, or none.
        permissions: approved
          ? Object.fromEntries(Object.entries(params.permissions ?? {}).filter(([, value]) => value !== null))
          : {},
        scope: approved && answer.scope === "session" ? "session" : "turn",
      });
    }
    if (method === "mcpServer/elicitation/request") {
      // Codex asks through this for a call of an MCP tool.
      config.onElicitation?.(params);
      // Full access: the adapter accepts, as t3code does. Codex sends the
      // request also with the granular policy of Full access.
      if (config.acceptElicitations === true) {
        return thisTurn.connection.respond(id, { action: "accept", content: {} });
      }
      if (!liveTurn) return thisTurn.connection.respond(id, { action: "decline" });
      const answer = await ask({
        kind: "approval",
        message: `${params.serverName}: ${params.message ?? params.title ?? "(no message)"}`,
        schema: approvalSchema(["accept"]),
      });
      if (answer === STOPPED) {
        return thisTurn.connection.respond(id, { action: "cancel" });
      }
      return thisTurn.connection.respond(
        id,
        isRecord(answer) && answer.approved === true
          ? { action: "accept", content: {} }
          : { action: "decline" },
      );
    }
    if (method === "item/tool/requestUserInput") {
      const questions = Array.isArray(params.questions) ? params.questions : [];
      // Without a live turn, and after a stop: no answer.
      const answer = liveTurn
        ? await ask({
            kind: "question",
            message: questions.map((question) => question.question).join("\n"),
            schema: questionSchema(questions),
          })
        : undefined;
      return thisTurn.connection.respond(id, {
        answers: Object.fromEntries(
          questions.flatMap((question) => {
            const value = isRecord(answer) ? answer[question.id] : undefined;
            if (value === undefined || value === null) return [];
            const texts = (Array.isArray(value) ? value : [value]).map(String);
            return [[question.id, { answers: texts }]];
          }),
        ),
      });
    }
    // The legacy approvals, dynamic tools, token refresh.
    return thisTurn.connection.refuse(id, `The probe does not answer ${method}.`);
  };
  return { onServerRequest };
}
