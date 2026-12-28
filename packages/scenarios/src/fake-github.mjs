import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { clockFileOf, now } from "./clock.mjs";
import { json, readBody } from "./fake-http.mjs";
import { gitOf } from "./instance-git.mjs";

const owner = "acme";
const name = "example";
const repository = `${owner}/${name}`;
const login = "cogwork-scenario";
const token = "scenario-github-token";
const noPages = { hasNextPage: false, endCursor: null };
const pullAlias = /(\w+): pullRequest\(number: \$(\w+)\)/g;
const fileStatuses = { A: "added", D: "removed", M: "modified", R: "renamed" };
const compareStatuses = [
  { status: "diverged", holds: (ahead, behind) => ahead > 0 && behind > 0 },
  { status: "ahead", holds: (ahead) => ahead > 0 },
  { status: "behind", holds: (_ahead, behind) => behind > 0 },
];

class PullRequestRefusal extends Error {}

const isPullRequest = (item) => item.head !== undefined;
const isMerged = (pull) => pull.mergeCommit !== null;
const pullStateOf = (pull) => (isMerged(pull) ? "merged" : pull.state);

const compareStatusOf = (ahead, behind) =>
  compareStatuses.find(({ holds }) => holds(ahead, behind))?.status ?? "identical";

const decode = (value) => (value === undefined ? undefined : decodeURIComponent(value));

const onRepository = (suffix) => new RegExp(`^/repos/${owner}/${name}${suffix.source}$`);

const pullJson = (pull) => ({
  number: pull.number,
  title: pull.title,
  body: pull.body,
  html_url: `https://github.com/${repository}/pull/${pull.number}`,
  user: { login: pull.author },
  draft: false,
  state: pull.state,
  merged: isMerged(pull),
  merged_at: pull.mergedAt,
  closed_at: pull.closedAt,
  mergeable_state: "clean",
  head: { sha: pull.headSha, ref: pull.head, repo: { full_name: repository } },
  base: { sha: pull.baseSha, ref: pull.base },
  author_association: "MEMBER",
  created_at: pull.createdAt,
  updated_at: pull.updatedAt,
  stack: null,
});

const issueJson = (item) => ({
  node_id: `I_${item.number}`,
  number: item.number,
  title: item.title,
  body: item.body,
  html_url: `https://github.com/${repository}/${isPullRequest(item) ? "pull" : "issues"}/${item.number}`,
  labels: item.labels.map((label) => ({ name: label })),
  assignees: [],
  state: item.state,
  created_at: item.createdAt,
  updated_at: item.updatedAt,
  user: { login: item.author },
  pull_request: isPullRequest(item) ? {} : undefined,
});

const commentJson = (comment) => ({
  id: comment.id,
  body: comment.body,
  created_at: comment.createdAt,
  author_association: comment.author === login ? "OWNER" : "MEMBER",
  user: { login: comment.author, type: "User" },
});

const checkRunJson = (check) => ({
  id: check.id,
  name: check.name,
  status: "completed",
  conclusion: check.conclusion,
  started_at: check.completedAt,
  completed_at: check.completedAt,
  details_url: null,
  output: { title: check.name, summary: check.summary },
});

const closingReferences = (pull) => ({ number: pull.number, closingIssuesReferences: { nodes: [] } });

const pullStateNode = (pull) => ({
  number: pull.number,
  state: pullStateOf(pull).toUpperCase(),
  headRefName: pull.head,
  baseRefName: pull.base,
  mergedAt: pull.mergedAt,
  mergeCommit: isMerged(pull) ? { oid: pull.mergeCommit } : null,
});

const headFilter = (url) => {
  const head = url.searchParams.get("head");
  return (pull) => head === null || head === `${owner}:${pull.head}`;
};

const stateFilter = (url) => {
  const state = url.searchParams.get("state") ?? "open";
  return (pull) => state === "all" || state === pull.state;
};

/**
 * @typedef {object} FakePullRequest
 * @property {number} number
 * @property {string} title
 * @property {string} head
 * @property {string} headSha
 */

/**
 * @typedef {object} FakeComment
 * @property {string} author
 * @property {string} body
 */

/**
 * @typedef {object} FakeGitHub
 * @property {string} repository
 * @property {string} checkout
 * @property {string} token
 * @property {(pull: { title: string; branch: string; body?: string }) => Promise<FakePullRequest>} openPullRequest
 * @property {(number: number) => Promise<{ sha: string }>} mergePullRequest Makes a merge commit on the base branch
 *   of the remote, at the time of the instance, and gives it. The head branch and `checkout` stay as they are.
 *   Rejects for a pull request that is not open or that has a conflict, and changes nothing.
 * @property {(number: number) => Promise<void>} closePullRequest Closes a pull request with no merge, at the time of
 *   the instance. Rejects for a pull request that is not open.
 * @property {(number: number, check: { name: string; summary?: string }) => void} failCheck
 * @property {(number: number, comment: FakeComment) => void} comment
 * @property {(number: number) => ReadonlyArray<FakeComment>} comments
 * @property {ReadonlyArray<string>} unanswered
 * @property {import("node:http").RequestListener} handle
 */

/**
 * @param {string} root
 * @param {string} home
 */
export const makeFakeGitHub = async (root, home) => {
  const clock = clockFileOf(root);
  const isoNow = () => new Date(now(clock)).toISOString();
  const remotes = path.join(root, "github");
  const remote = path.join(remotes, owner, `${name}.git`);
  const checkout = path.join(root, "projects", name);
  const git = gitOf(home);

  const gitConfig = [
    "[user]",
    "\tname = Cogwork Scenario",
    "\temail = scenario@cogwork.invalid",
    "[init]",
    "\tdefaultBranch = main",
    `[url "${remotes}/"]`,
    "\tinsteadOf = https://github.com/",
    "\tinsteadOf = git@github.com:",
    "\tinsteadOf = ssh://git@github.com/",
    "",
  ].join("\n");
  await writeFile(path.join(home, ".gitconfig"), gitConfig);
  await mkdir(path.dirname(remote), { recursive: true });
  await mkdir(checkout, { recursive: true });
  await git(remotes, "init", "--bare", remote);
  await git(checkout, "init");
  await writeFile(path.join(checkout, "README.md"), "# example\n");
  await git(checkout, "add", "README.md");
  await git(checkout, "commit", "-m", "Initial commit");
  await git(checkout, "remote", "add", "origin", `https://github.com/${repository}.git`);
  await git(checkout, "push", "origin", "main");

  const items = new Map();
  const checks = new Map();
  const unanswered = [];
  const counters = { item: 0, comment: 0, check: 0 };
  const tipOf = (branch) => git(remote, "rev-parse", `refs/heads/${branch}`);

  const compare = async (range) => {
    const [base, head] = range.split("...");
    const [behind, ahead] = (await git(remote, "rev-list", "--left-right", "--count", `${base}...${head}`))
      .split(/\s+/)
      .map(Number);
    const changed = (await git(remote, "diff", "--numstat", base, head)).split("\n").filter(Boolean);
    const files = await Promise.all(
      changed.map(async (line) => {
        const [additions, deletions, filename] = line.split("\t");
        const letter = (await git(remote, "diff", "--name-status", base, head, "--", filename)).charAt(0);
        return {
          filename,
          status: fileStatuses[letter] ?? "modified",
          additions: Number(additions),
          deletions: Number(deletions),
          changes: Number(additions) + Number(deletions),
          patch: await git(remote, "diff", base, head, "--", filename),
        };
      }),
    );
    return { status: compareStatusOf(ahead, behind), files };
  };

  const itemOf = (number) => {
    const item = items.get(Number(number));
    if (item === undefined) throw new Error(`The fake GitHub has no issue or pull request #${number}`);
    return item;
  };
  const pullOf = (number) => {
    const item = itemOf(number);
    if (!isPullRequest(item)) throw new Error(`#${number} is an issue, not a pull request`);
    return item;
  };
  const touch = (item) => {
    item.updatedAt = isoNow();
  };
  const report = (number, check, conclusion) => {
    const pull = pullOf(number);
    const runs = (checks.get(pull.headSha) ?? []).filter(({ name: existing }) => existing !== check.name);
    counters.check += 1;
    checks.set(pull.headSha, [
      ...runs,
      {
        id: counters.check,
        name: check.name,
        conclusion,
        summary: check.summary ?? null,
        completedAt: isoNow(),
      },
    ]);
  };
  const addComment = (number, comment) => {
    const item = itemOf(number);
    counters.comment += 1;
    const added = { id: counters.comment, ...comment, createdAt: isoNow() };
    item.comments.push(added);
    touch(item);
    return added;
  };
  const pulls = () => [...items.values()].filter(isPullRequest);
  const openPulls = () => pulls().filter(({ state }) => state === "open");
  const openPullOf = (number) => {
    const pull = pullOf(number);
    if (pull.state !== "open")
      throw new PullRequestRefusal(`Pull request #${number} is ${pullStateOf(pull)} already`);
    return pull;
  };
  const mergedTreeOf = async (pull, base, head) => {
    try {
      return await git(remote, "merge-tree", "--write-tree", base, head);
    } catch (error) {
      // Git ends with the code 1 only for a conflict.
      if (error.cause?.code !== 1) throw error;
      throw new PullRequestRefusal(`Pull request #${pull.number} has a conflict with ${pull.base}`, {
        cause: error,
      });
    }
  };
  const merge = async (number, at) => {
    const pull = openPullOf(number);
    const base = await tipOf(pull.base);
    const head = await tipOf(pull.head);
    const tree = await mergedTreeOf(pull, base, head);
    const message = `Merge pull request #${pull.number} from ${owner}/${pull.head}`;
    const gitAtTime = gitOf(home, { GIT_AUTHOR_DATE: at, GIT_COMMITTER_DATE: at });
    const sha = await gitAtTime(remote, "commit-tree", tree, "-p", base, "-p", head, "-m", message);
    await git(remote, "update-ref", `refs/heads/${pull.base}`, sha, base);
    Object.assign(pull, {
      state: "closed",
      headSha: head,
      mergeCommit: sha,
      mergedAt: at,
      closedAt: at,
      updatedAt: at,
    });
    return { sha };
  };
  const close = (number, at) => {
    Object.assign(openPullOf(number), { state: "closed", closedAt: at, updatedAt: at });
  };
  const queue = { last: Promise.resolve() };
  const inTurn = (change) => (number) => {
    const at = isoNow();
    const changed = queue.last.then(() => change(number, at));
    queue.last = changed.catch(() => {});
    return changed;
  };
  const mergePullRequest = inTurn(merge);
  const closePullRequest = inTurn(close);

  const answerEachPull =
    (nodeOf) =>
    ({ query, variables }) => ({
      data: {
        repository: Object.fromEntries(
          [...query.matchAll(pullAlias)].map(([, alias, variable]) => {
            const pull = pulls().find(({ number }) => number === variables[variable]);
            return [alias, pull === undefined ? null : nodeOf(pull)];
          }),
        ),
      },
    });

  const graphqlAnswers = [
    {
      marker: "query ClosingReferences(",
      answer: () => ({
        data: {
          repository: {
            pullRequests: { pageInfo: noPages, nodes: openPulls().map(closingReferences) },
          },
        },
      }),
    },
    { marker: "query PullClosingReferences(", answer: answerEachPull(closingReferences) },
    { marker: "query PullStates(", answer: answerEachPull(pullStateNode) },
    {
      marker: "query IssuePullReferences(",
      answer: () => ({
        data: { repository: { issue: { timelineItems: { pageInfo: noPages, nodes: [] } } } },
      }),
    },
    { marker: "query IssueFieldValues(", answer: () => ({ data: { nodes: [] } }) },
  ];

  const routes = [
    { method: "GET", pattern: /^\/user$/, answer: () => ({ login }) },
    {
      method: "GET",
      pattern: /^\/rate_limit$/,
      answer: () => ({
        resources: { core: { remaining: 5000, reset: Math.floor(now(clock) / 1000) + 3600 } },
      }),
    },
    { method: "GET", pattern: new RegExp(`^/orgs/${owner}/issue-fields$`), answer: () => [] },
    {
      method: "POST",
      pattern: /^\/graphql$/,
      answer: (_url, body) => graphqlAnswers.find(({ marker }) => body.query.includes(marker))?.answer(body),
    },
    {
      method: "GET",
      pattern: onRepository(/\/pulls/),
      answer: (url) => pulls().filter(stateFilter(url)).filter(headFilter(url)).map(pullJson),
    },
    {
      method: "GET",
      pattern: onRepository(/\/pulls\/(\d+)/),
      answer: (_url, _body, number) => pullJson(pullOf(number)),
    },
    {
      method: "PUT",
      pattern: onRepository(/\/pulls\/(\d+)\/merge/),
      answer: async (_url, _body, number) => ({
        ...(await mergePullRequest(number)),
        merged: true,
        message: "Pull Request successfully merged",
      }),
    },
    { method: "GET", pattern: onRepository(/\/pulls\/\d+\/(?:reviews|comments)/), answer: () => [] },
    {
      method: "GET",
      pattern: onRepository(/\/pulls\/\d+\/requested_reviewers/),
      answer: () => ({ users: [] }),
    },
    {
      method: "GET",
      pattern: onRepository(/\/commits\/([^/]+)\/check-runs/),
      answer: (_url, _body, sha) => ({ check_runs: (checks.get(sha) ?? []).map(checkRunJson) }),
    },
    {
      method: "GET",
      pattern: onRepository(/\/compare\/(.+)/),
      answer: (_url, _body, range) => compare(range),
    },
    {
      method: "GET",
      pattern: onRepository(/\/git\/ref\/heads\/(.+)/),
      answer: async (_url, _body, branch) => ({ object: { sha: await tipOf(branch) } }),
    },
    {
      method: "GET",
      pattern: onRepository(/\/collaborators\/[^/]+\/permission/),
      answer: () => ({ permission: "write" }),
    },
    { method: "GET", pattern: onRepository(/\/assignees/), answer: () => [{ login, type: "User" }] },
    {
      method: "GET",
      pattern: onRepository(/\/issues/),
      answer: () =>
        items
          .values()
          .filter(({ state }) => state === "open")
          .map(issueJson)
          .toArray(),
    },
    {
      method: "GET",
      pattern: onRepository(/\/issues\/(\d+)/),
      answer: (_url, _body, number) => issueJson(itemOf(number)),
    },
    {
      method: "GET",
      pattern: onRepository(/\/issues\/(\d+)\/comments/),
      answer: (_url, _body, number) => itemOf(number).comments.map(commentJson),
    },
    {
      method: "POST",
      pattern: onRepository(/\/issues\/(\d+)\/comments/),
      answer: (_url, body, number) => commentJson(addComment(number, { author: login, body: body.body })),
    },
    {
      method: "GET",
      pattern: onRepository(/\/issues\/\d+\/(?:events|dependencies\/blocked_by)/),
      answer: () => [],
    },
    { method: "GET", pattern: onRepository(/\/labels/), answer: () => [] },
  ];

  const answer = async (method, url, body) => {
    const route = routes.find(
      (candidate) => candidate.method === method && candidate.pattern.test(url.pathname),
    );
    if (route === undefined) return undefined;
    const [, captured] = route.pattern.exec(url.pathname);
    return route.answer(url, body, decode(captured));
  };

  const reportUnanswered = (response, entry, message) => {
    unanswered.push(entry);
    json(response, 404, { message });
  };

  /** @type {import("node:http").RequestListener} */
  const handle = async (request, response) => {
    const url = new URL(request.url ?? "/", "https://api.github.com");
    if (request.headers.authorization !== `Bearer ${token}`) {
      json(response, 401, { message: "Bad credentials" });
      return;
    }
    const label = `${request.method} ${url.pathname}${url.search}`;
    try {
      const body = await answer(request.method, url, await readBody(request));
      if (body === undefined) return reportUnanswered(response, label, "Not Found");
      return json(response, request.method === "POST" ? 201 : 200, body);
    } catch (error) {
      if (error instanceof PullRequestRefusal)
        return json(response, 405, { message: "Pull Request is not mergeable" });
      return reportUnanswered(response, `${label}: ${error.message}`, error.message);
    }
  };

  return {
    repository,
    checkout,
    token,
    handle,
    unanswered,
    openPullRequest: async ({ title, branch, body = "" }) => {
      await git(checkout, "switch", "-c", branch, "main");
      await writeFile(path.join(checkout, `${branch}.txt`), `${title}\n`);
      await git(checkout, "add", `${branch}.txt`);
      await git(checkout, "commit", "-m", title);
      await git(checkout, "push", "origin", branch);
      await git(checkout, "switch", "main");
      counters.item += 1;
      const openedAt = isoNow();
      const pull = {
        number: counters.item,
        title,
        body,
        head: branch,
        headSha: await tipOf(branch),
        base: "main",
        baseSha: await tipOf("main"),
        author: login,
        state: "open",
        labels: [],
        comments: [],
        createdAt: openedAt,
        updatedAt: openedAt,
        closedAt: null,
        mergedAt: null,
        mergeCommit: null,
      };
      items.set(pull.number, pull);
      return { number: pull.number, title, head: branch, headSha: pull.headSha };
    },
    mergePullRequest,
    closePullRequest,
    failCheck: (number, check) => report(number, check, "failure"),
    comment: (number, comment) => {
      addComment(number, comment);
    },
    comments: (number) => itemOf(number).comments.map(({ author, body }) => ({ author, body })),
  };
};
