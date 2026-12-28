import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { clockFileOf, now } from "./clock.mjs";
import { makeCommits } from "./fake-github-commits.mjs";
import { makeIssues } from "./fake-github-issues.mjs";
import { makePeople } from "./fake-github-people.mjs";
import { makePullRequests } from "./fake-github-pull-requests.mjs";
import { GitHubRefusal, name, onRepository, owner, repository } from "./fake-github-repository.mjs";
import { json, readBody } from "./fake-http.mjs";
import { gitOf } from "./instance-git.mjs";

const login = "cogwork-scenario";
const token = "scenario-github-token";

const decode = (value) => (value === undefined ? undefined : decodeURIComponent(value));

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
 * @typedef {object} FakePerson
 * @property {string} login
 * @property {"write" | "read"} [permission] The permission for the repository. The default is "write".
 * @property {"User" | "Bot"} [type] The default is "User".
 */

/**
 * @typedef {object} NewPullRequest
 * @property {string} title
 * @property {string} branch The head branch. It gets one commit, which adds the file `<branch>.txt`.
 * @property {string} [body] The default is an empty text.
 * @property {string} [by] The login of the author.
 * @property {number} [closes] The number of an issue. The body gets the line `Closes #<number>`, the closing issues
 *   of the pull request have the issue, and a merge closes it.
 * @property {number} [below] The number of the pull request under it in the stack, which is the top of its stack or
 *   is in no stack. The base branch is the head branch of that pull request. The default base branch is `main`.
 */

/**
 * @typedef {object} NewIssue
 * @property {string} title
 * @property {string} [body] The default is an empty text.
 * @property {ReadonlyArray<string>} [labels] The names of the labels. Each one is an act of `by`.
 * @property {ReadonlyArray<string>} [assignees] The logins of the assignees. Each one is an act of `by`.
 * @property {ReadonlyArray<number>} [blockedBy] The numbers of the issues that block it.
 * @property {string} [by] The login of the author.
 */

/**
 * @typedef {object} NewReviewComment
 * @property {string} [body] The default is "A review comment".
 * @property {string} [by] The login of the author.
 * @property {string} [path] The default is the first file that the pull request changes.
 * @property {number} [line] The default is 1.
 */

/**
 * @typedef {object} NewCommit
 * @property {string} [by] The login of the account. It is the name of the Git author of the commit.
 * @property {string} [message] The default is "A further change".
 * @property {Record<string, string>} [files] A text for each path. With no `files`, the commit adds one line to the
 *   file that `openPullRequest` made.
 */

/**
 * The fake GitHub. Its verbs take effect in the order of the calls.
 *
 * `by` and `author` are the login of an account. The default is the account of the instance, and a login that
 * `person` did not add is an error. A number that the repository does not have is an error too. A verb works on a
 * closed issue or pull request, but `mergePullRequest` and `closePullRequest` do not. `comment`, `comments` and
 * `failCheck` give no Promise and throw their errors. Each other verb rejects.
 *
 * @typedef {object} FakeGitHub
 * @property {string} repository
 * @property {string} checkout
 * @property {string} token
 * @property {string} login The account of the instance. It is a `User` with the permission `write`.
 * @property {(person: FakePerson) => Promise<{ login: string }>} person Adds an account. Rejects for a login that
 *   exists.
 * @property {(issue: NewIssue) => Promise<{ number: number, title: string }>} openIssue
 * @property {(number: number, options?: { by?: string }) => Promise<void>} closeIssue Changes nothing for an issue
 *   that is closed. Rejects for a pull request.
 * @property {(number: number, label: string, options?: { by?: string }) => Promise<void>} addLabel Adds a label to an
 *   issue or a pull request. Changes nothing when it has the label.
 * @property {(number: number, login: string) => Promise<void>} assign Adds one assignee to an issue or a pull request,
 *   as the account of the instance. Changes nothing when it has the assignee.
 * @property {(pull: NewPullRequest) => Promise<FakePullRequest>} openPullRequest
 * @property {(number: number) => Promise<{ sha: string }>} mergePullRequest Makes a merge commit on the base branch
 *   of the remote, at the time of the instance, and gives it. The head branch and `checkout` stay as they are.
 *   Closes the issue of `closes`. Rejects for a pull request that is not open or that has a conflict, and changes
 *   nothing.
 * @property {(number: number) => Promise<void>} closePullRequest Closes a pull request with no merge, at the time of
 *   the instance. Rejects for a pull request that is not open.
 * @property {(number: number, comment?: NewReviewComment) => Promise<void>} reviewComment Adds a comment to a line of a
 *   pull request.
 * @property {(number: number, commit?: NewCommit) => Promise<{ sha: string }>} pushCommit Adds a commit to the head
 *   branch in the remote, at the time of the instance. The new commit has no check, and `checkout` stays as it is.
 *   A push with `cogwork.git` changes the head of the pull request too.
 * @property {(number: number) => Promise<{ sha: string }>} makeConflict Adds a commit to the base branch in the remote.
 *   It gives a different text to the first file that the pull request changes, so the pull request cannot merge.
 * @property {(number: number, check: { name: string; summary?: string }) => void} failCheck Gives the present head
 *   commit of a pull request a failed check. It replaces the check of that commit with the same `name`. `summary` is
 *   the text of the output, and there is none by default.
 * @property {(number: number, comment: { author?: string; body: string }) => void} comment Adds a comment to an
 *   issue or a pull request.
 * @property {(number: number) => ReadonlyArray<FakeComment>} comments Gives each comment of an issue or a pull
 *   request, the oldest first: those of a Scenario and those that Cogwork wrote. It has no review comment.
 * @property {ReadonlyArray<string>} unanswered
 * @property {import("node:http").RequestListener} handle
 */

/**
 * @param {string} root
 * @param {string} home
 * @returns {Promise<FakeGitHub>}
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

  const commits = await makeCommits({ home, remote, worktree: path.join(remotes, "commits") });

  const queue = { last: Promise.resolve() };
  const inTurn =
    (change) =>
    (...given) => {
      const at = isoNow();
      const changed = queue.last.then(() => change(at, ...given));
      queue.last = changed.catch(() => {});
      return changed;
    };
  const people = makePeople(login);
  const issues = makeIssues({ people, isoNow, inTurn });
  const pullRequests = makePullRequests({ people, issues, commits, inTurn, home, remote, checkout });

  const checks = new Map();
  const unanswered = [];
  const counters = { check: 0 };
  const report = (number, check, conclusion) => {
    const { headSha } = pullRequests.pullOf(number);
    const runs = (checks.get(headSha) ?? []).filter(({ name: existing }) => existing !== check.name);
    counters.check += 1;
    checks.set(headSha, [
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

  const graphqlAnswers = [
    ...pullRequests.graphqlAnswers,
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
      pattern: onRepository(/\/commits\/([^/]+)\/check-runs/),
      answer: (_url, _body, sha) => ({ check_runs: (checks.get(sha) ?? []).map(checkRunJson) }),
    },
    ...people.routes,
    ...issues.routes,
    ...pullRequests.routes,
    ...commits.routes,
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
      if (error instanceof GitHubRefusal) return json(response, error.status, { message: error.answer });
      return reportUnanswered(response, `${label}: ${error.message}`, error.message);
    }
  };

  return {
    repository,
    checkout,
    token,
    login,
    handle,
    unanswered,
    person: inTurn((_at, person) => people.person(person)),
    ...issues.verbs,
    ...pullRequests.verbs,
    failCheck: (number, check) => report(number, check, "failure"),
  };
};
