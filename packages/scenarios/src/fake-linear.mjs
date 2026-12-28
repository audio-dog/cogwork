import { randomUUID } from "node:crypto";

import { json, readBody } from "./fake-http.mjs";

const operationName = /^[ \t]*(?:query|mutation)\s+(\w+)/m;
const stateTypes = {
  Backlog: "backlog",
  Todo: "unstarted",
  "In Progress": "started",
  Done: "completed",
  Canceled: "canceled",
};

class EntityNotFound extends Error {}

const requireInFake = (entity, kind, name) => {
  if (entity === undefined) throw new Error(`The fake Linear has no ${kind} \`${name}\`.`);
  return entity;
};

const lookUp = (table, name, kind) =>
  requireInFake(Object.hasOwn(table, name) ? table[name] : undefined, kind, name);

const requireEntity = (entity, kind) => {
  if (entity === undefined) throw new EntityNotFound(`Entity not found: ${kind}`);
  return entity;
};

const comparators = {
  in: (value, operands) => operands.includes(value),
  nin: (value, operands) => !operands.includes(value),
  gte: (value, operand) => Date.parse(value) >= Date.parse(operand),
};

const satisfies = (value, conditions) =>
  Object.entries(conditions).every(([name, operand]) =>
    lookUp(comparators, name, "comparator")(value, operand),
  );

const matchesNoIssue = () => false;

const issueFilters = {
  id: (issue, conditions) => satisfies(issue.id, conditions),
  updatedAt: (issue, conditions) => satisfies(issue.updatedAt, conditions),
  state: (issue, fields) =>
    Object.entries(fields).every(([name, conditions]) =>
      satisfies(lookUp(issue.state, name, "field of a state"), conditions),
    ),
  or: (issue, filters) => filters.some((filter) => matches(issue, filter)),
  labels: matchesNoIssue,
  assignee: matchesNoIssue,
  comments: matchesNoIssue,
  hasBlockingRelations: matchesNoIssue,
};

const matches = (issue, filter) =>
  Object.entries(filter).every(([name, condition]) =>
    lookUp(issueFilters, name, "issue filter")(issue, condition),
  );

const slugOf = (name) => name.toLowerCase().replaceAll(" ", "-");

const connectionOf = (nodes) => ({ nodes, pageInfo: { hasNextPage: false, endCursor: null } });

const stateOf = (name) => ({ name, type: stateTypes[name] ?? "unstarted" });

const statesOf = ({ id, issues }) =>
  [...new Set([...Object.keys(stateTypes), ...issues.map(({ state }) => state.name)])].map((name) => ({
    id: `${id}-${slugOf(name)}`,
    ...stateOf(name),
  }));

const issueJson = (issue) => ({
  ...issue,
  description: null,
  priority: 0,
  assignee: null,
  labels: connectionOf([]),
  comments: connectionOf([]),
  latestComment: connectionOf([]),
  proposalComments: connectionOf([]),
  inverseRelations: connectionOf([]),
  history: connectionOf([]),
});

const issuesJson = (issues, filter = {}) =>
  connectionOf(issues.filter((issue) => matches(issue, filter)).map(issueJson));

const teamJson = (team, filter) => ({
  id: team.id,
  key: team.key,
  name: team.name,
  states: connectionOf(statesOf(team)),
  issues: issuesJson(team.issues, filter),
});

const issuesOf = ({ teams }) => teams.flatMap(({ issues }) => issues);

const issueRead = {
  variables: ["id", "after"],
  answer: (workspace, { id }) => ({
    issue: issueJson(
      requireEntity(
        issuesOf(workspace).find((issue) => issue.id === id || issue.identifier === id),
        "Issue",
      ),
    ),
  }),
};

const teamIssuesVariables = ["filter", "after", "bot", "ledger", "proposal"];

// The engine sends more than one query with the name `TeamsByKey` or `TeamById`, and only the variables tell
// them apart.
const operations = {
  viewer: {
    variables: [],
    answer: ({ viewerId, account }) => ({
      viewer: { id: viewerId, name: account, displayName: account, active: true },
    }),
  },
  organization: {
    variables: [],
    answer: ({ id, name }) => ({
      // `@linear/sdk` reads `projectStatuses` with no check.
      organization: { id, name, urlKey: slugOf(name), projectStatuses: [] },
    }),
  },
  teams: {
    variables: ["first", "after"],
    answer: ({ teams }) => ({ teams: connectionOf(teams.map((team) => teamJson(team))) }),
  },
  TriggerIssue: issueRead,
  IssueComments: issueRead,
  IssueInverseRelations: issueRead,
  IssueHistory: issueRead,
  TeamsByKey: {
    variables: ["key", ...teamIssuesVariables],
    answer: ({ teams }, { key, filter }) => ({
      teams: connectionOf(teams.filter((team) => team.key === key).map((team) => teamJson(team, filter))),
    }),
  },
  TeamById: {
    variables: ["id", ...teamIssuesVariables],
    answer: ({ teams }, { id, filter }) => ({
      team: teamJson(
        requireEntity(
          teams.find((team) => team.id === id),
          "Team",
        ),
        filter,
      ),
    }),
  },
  ChangedBlockers: {
    variables: ["filter", "after"],
    answer: (workspace, { filter }) => ({ issues: issuesJson(issuesOf(workspace), filter) }),
  },
};

const answerOf = (workspace, { operation, variables }) => {
  const { variables: known, answer } = operations[operation];
  const unknown = Object.keys(variables).find((name) => !known.includes(name));
  if (unknown !== undefined) throw new Error(`The fake Linear does not know the variable \`${unknown}\`.`);
  return answer(workspace, variables);
};

const errorBody = (type, message) => ({ errors: [{ message, extensions: { type } }] });

const readRequest = async (request) => {
  const key = request.headers.authorization;
  const target = `${request.method} ${request.url}`;
  if (target !== "POST /graphql") return { operation: target, variables: {}, key };
  const { query, variables = {} } = await readBody(request);
  return { operation: operationName.exec(query)?.[1] ?? query, variables, key };
};

/**
 * @typedef {object} FakeLinearRequest
 * @property {string} operation The name of the GraphQL operation.
 * @property {Record<string, unknown>} variables
 * @property {string | undefined} key
 */

/**
 * A verb that names a workspace, a team or a key that the fake does not have rejects.
 *
 * @typedef {object} FakeLinear
 * @property {(workspace: { key: string, name: string, account: string }) => Promise<void>} workspace Adds a
 *   workspace that accepts this new key. `account` is the name of the person of the key. Before the first call,
 *   Linear rejects each key.
 * @property {(team: { name: string, key: string, workspace?: string }) => Promise<void>} team Adds a team to the
 *   first workspace with this name, or to the first workspace.
 * @property {(key: string) => Promise<void>} removeTeam Removes the team and its issues.
 * @property {(issue: { team: string, number: number, title: string, state?: string }) => Promise<{ key: string, url: string }>} issue
 *   Adds an issue to the team with this key. `state` is the name of its state, "Todo" when absent. It rejects for
 *   a number that the team has already.
 * @property {(key: string) => Promise<void>} revokeKey Makes Linear reject a key that it accepts.
 * @property {(status: number) => Promise<void>} answer Gives each later request this HTTP status and no data,
 *   until `answer(200)`.
 * @property {() => ReadonlyArray<FakeLinearRequest>} requests Each request, also one that Linear rejected.
 * @property {ReadonlyArray<string>} unanswered The operations that the fake does not answer.
 * @property {import("node:http").RequestListener} handle
 */

/**
 * @param {() => number} now The time of the instance in milliseconds.
 * @returns {FakeLinear}
 */
export const makeFakeLinear = (now) => {
  const workspaces = [];
  const requests = [];
  const unanswered = [];
  const forced = { status: 200 };

  const workspaceWith = (key) => workspaces.find((workspace) => workspace.key === key);
  const workspaceOfTeam = (key) =>
    requireInFake(
      workspaces.find(({ teams }) => teams.some((team) => team.key === key)),
      "team",
      key,
    );

  const reportUnanswered = (response, entry, message) => {
    unanswered.push(entry);
    json(response, 400, errorBody("graphql error", message));
  };

  /** @type {import("node:http").RequestListener} */
  const handle = async (request, response) => {
    // A daemon that a Scenario stops can cut its request, and an error here would end the test process.
    const sent = await readRequest(request).catch(() => undefined);
    if (sent === undefined)
      return json(response, 400, errorBody("graphql error", "The fake Linear cannot read the request."));
    requests.push(sent);
    if (forced.status !== 200) return json(response, forced.status, {});
    const workspace = workspaceWith(sent.key);
    if (workspace === undefined)
      return json(
        response,
        401,
        errorBody("authentication error", "Authentication required, not authenticated"),
      );
    const { operation } = sent;
    if (!Object.hasOwn(operations, operation))
      return reportUnanswered(response, operation, `The fake Linear does not answer \`${operation}\`.`);
    try {
      return json(response, 200, { data: answerOf(workspace, sent) });
    } catch (error) {
      if (error instanceof EntityNotFound)
        return json(response, 200, errorBody("invalid input", error.message));
      const problem = `${operation}: ${error.message}`;
      return reportUnanswered(response, problem, problem);
    }
  };

  return {
    handle,
    unanswered,
    requests: () => [...requests],
    workspace: async ({ key, name, account }) => {
      workspaces.push({ id: randomUUID(), viewerId: randomUUID(), key, name, account, teams: [] });
    },
    team: async ({ name, key, workspace = workspaces[0]?.name }) => {
      const { teams } = requireInFake(
        workspaces.find((candidate) => candidate.name === workspace),
        "workspace",
        workspace,
      );
      teams.push({ id: randomUUID(), name, key, issues: [] });
    },
    removeTeam: async (key) => {
      const workspace = workspaceOfTeam(key);
      workspace.teams = workspace.teams.filter((team) => team.key !== key);
    },
    issue: async ({ team: teamKey, number, title, state = "Todo" }) => {
      const workspace = workspaceOfTeam(teamKey);
      const { issues } = workspace.teams.find(({ key }) => key === teamKey);
      const identifier = `${teamKey}-${number}`;
      if (issues.some((issue) => issue.identifier === identifier))
        throw new Error(`The fake Linear has the issue \`${identifier}\` already.`);
      const url = `https://linear.app/${slugOf(workspace.name)}/issue/${identifier}`;
      const createdAt = new Date(now()).toISOString();
      issues.push({
        id: randomUUID(),
        identifier,
        title,
        url,
        state: stateOf(state),
        createdAt,
        updatedAt: createdAt,
      });
      return { key: identifier, url };
    },
    revokeKey: async (key) => {
      requireInFake(workspaceWith(key), "workspace with the key", key).key = null;
    },
    answer: async (status) => {
      forced.status = status;
    },
  };
};
