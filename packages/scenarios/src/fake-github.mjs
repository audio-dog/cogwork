import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { clockFileOf, now } from "./clock.mjs";
import { makePeople } from "./fake-github-people.mjs";
import { defaultRepository, makeRepositories, organization } from "./fake-github-repositories.mjs";
import { GitHubRefusal } from "./fake-github-repository.mjs";
import { json, readBody } from "./fake-http.mjs";

const login = "cogwork-scenario";
const token = "scenario-github-token";

const decode = (value) => (value === undefined ? undefined : decodeURIComponent(value));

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
 * @property {string} branch The head branch. A branch that is in the remote stays as it is: its tip is the head of the
 *   pull request. It needs a commit that the base branch does not have, and no open pull request to that base. The fake
 *   makes a branch that is not in the remote, with one commit that adds the file `<branch>.txt`.
 * @property {string} [body] The default is an empty text.
 * @property {string} [by] The login of the author.
 * @property {number} [closes] The number of an issue. The body gets the line `Closes #<number>`, the closing issues
 *   of the pull request have the issue, and a merge closes it.
 * @property {number} [below] The number of the pull request under it in the stack, which is the top of its stack or
 *   is in no stack. The base branch is the head branch of that pull request. The default base branch is `main`.
 * @property {string} [repository] The full name of the repository. The default is `acme/example`.
 */

/**
 * @typedef {object} NewIssue
 * @property {string} title
 * @property {string} [body] The default is an empty text.
 * @property {ReadonlyArray<string>} [labels] The names of the labels. Each one is an act of `by`.
 * @property {ReadonlyArray<string>} [assignees] The logins of the assignees. Each one is an act of `by`.
 * @property {ReadonlyArray<number>} [blockedBy] The numbers of the issues that block it.
 * @property {string} [by] The login of the author.
 * @property {string} [repository] The full name of the repository. The default is `acme/example`.
 */

/**
 * @typedef {object} NewReviewComment
 * @property {string} [body] The default is "A review comment".
 * @property {string} [by] The login of the author.
 * @property {string} [path] The default is the first file that the pull request changes.
 * @property {number} [line] The default is 1.
 * @property {string} [repository] The full name of the repository. The default is `acme/example`.
 */

/**
 * @typedef {object} NewCommit
 * @property {string} [by] The login of the account. It is the name of the Git author of the commit.
 * @property {string} [message] The default is "A further change".
 * @property {Record<string, string>} [files] A text for each path. With no `files`, the commit adds one line to the
 *   file `<branch>.txt`.
 * @property {string} [repository] The full name of the repository. The default is `acme/example`.
 */

/**
 * The fake GitHub. Its verbs take effect in the order of the calls.
 *
 * `by` and `author` are the login of an account. The default is the account of the instance, and a login that
 * `person` did not add is an error. A number that the repository does not have is an error too. A verb works on a
 * closed issue or pull request, but `mergePullRequest` and `closePullRequest` do not. `comment`, `comments`,
 * `failCheck`, `repositories` and `remote` give no Promise and throw their errors. Each other verb rejects.
 *
 * The key `repository` of a verb is the full name of a repository, for example "acme/docs". The default is
 * `acme/example`, and a name that the fake does not have is an error. Each repository counts its issues and pull
 * requests from 1. The people and their permissions are the same for each repository. The fake also makes a repository
 * for `POST /user/repos` of the API: it is of the account of the instance, its remote has no commit, and it has no clone.
 *
 * @typedef {object} FakeGitHub
 * @property {string} defaultRepository The full name of the repository that each instance has: `acme/example`.
 * @property {string} checkout The folder of the clone of `defaultRepository`.
 * @property {(name: string) => Promise<{ repository: string, checkout: string }>} repository Adds the private
 *   repository `acme/<name>` with its own remote and its own clone, and a first commit on `main`. Gives its full name
 *   and the folder of the clone. `name` is the short name. Rejects for a text with `/` and for a name that exists.
 * @property {() => ReadonlyArray<{ name: string, visibility: "private" | "public" }>} repositories Gives the full name
 *   and the visibility of each repository, in the order in which they came.
 * @property {(name: string) => string} remote Gives the folder of the remote of a repository, for `cogwork.git`. `name`
 *   is a full name, or the short name of a repository of `acme`.
 * @property {string} token
 * @property {string} login The account of the instance. It is a `User` with the permission `write`.
 * @property {(person: FakePerson) => Promise<{ login: string }>} person Adds an account. Rejects for a login that
 *   exists.
 * @property {(issue: NewIssue) => Promise<{ number: number, title: string }>} openIssue
 * @property {(number: number, options?: { by?: string, repository?: string }) => Promise<void>} closeIssue Changes nothing for an issue
 *   that is closed. Rejects for a pull request.
 * @property {(number: number, label: string, options?: { by?: string, repository?: string }) => Promise<void>} addLabel
 *   Adds a label to an issue or a pull request. Changes nothing when it has the label.
 * @property {(number: number, login: string, options?: { repository?: string }) => Promise<void>} assign Adds one assignee to an issue or a pull request,
 *   as the account of the instance. Changes nothing when it has the assignee.
 * @property {(pull: NewPullRequest) => Promise<FakePullRequest>} openPullRequest
 * @property {(number: number, options?: { repository?: string }) => Promise<{ sha: string }>} mergePullRequest Makes a merge commit on the base branch
 *   of the remote, at the time of the instance, and gives it. The head branch and `checkout` stay as they are.
 *   Closes the issue of `closes`. Rejects for a pull request that is not open or that has a conflict, and changes
 *   nothing.
 * @property {(number: number, options?: { repository?: string }) => Promise<void>} closePullRequest Closes a pull request with no merge, at the time of
 *   the instance. Rejects for a pull request that is not open.
 * @property {(number: number, comment?: NewReviewComment) => Promise<void>} reviewComment Adds a comment to a line of a
 *   pull request.
 * @property {(number: number, commit?: NewCommit) => Promise<{ sha: string }>} pushCommit Adds a commit to the head
 *   branch in the remote, at the time of the instance. The new commit has no check, and `checkout` stays as it is.
 *   A push with `cogwork.git` changes the head of the pull request too.
 * @property {(number: number, options?: { repository?: string }) => Promise<{ sha: string }>} makeConflict Adds a commit to the base branch in the remote.
 *   It gives a different text to the first file that the pull request changes, so the pull request cannot merge.
 * @property {(number: number, check: { name: string, summary?: string, repository?: string }) => void} failCheck Gives the present head
 *   commit of a pull request a failed check. It replaces the check of that commit with the same `name`. `summary` is
 *   the text of the output, and there is none by default.
 * @property {(number: number, comment: { author?: string, body: string, repository?: string }) => void} comment Adds a comment to an
 *   issue or a pull request.
 * @property {(number: number, options?: { repository?: string }) => ReadonlyArray<FakeComment>} comments Gives each comment of an issue or a pull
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
  await mkdir(remotes);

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
  const repositories = await makeRepositories({
    remotes,
    projects: path.join(root, "projects"),
    home,
    people,
    isoNow,
    inTurn,
  });
  const unanswered = [];

  const fieldValues = { marker: "query IssueFieldValues(", answer: () => ({ data: { nodes: [] } }) };
  const answerGraphql = (_url, body) => {
    const { owner, name } = body.variables;
    const answers = [...(repositories.find(`${owner}/${name}`)?.graphqlAnswers ?? []), fieldValues];
    return answers.find(({ marker }) => body.query.includes(marker))?.answer(body);
  };

  const accountRoutes = [
    { method: "GET", pattern: /^\/user$/, answer: () => ({ login }) },
    {
      method: "GET",
      pattern: /^\/rate_limit$/,
      answer: () => ({
        resources: { core: { remaining: 5000, reset: Math.floor(now(clock) / 1000) + 3600 } },
      }),
    },
    { method: "GET", pattern: new RegExp(`^/orgs/${organization}/issue-fields$`), answer: () => [] },
    { method: "POST", pattern: /^\/graphql$/, answer: answerGraphql },
    ...repositories.routes,
  ];

  const answer = async (method, url, body) => {
    const { routes, pathname } = repositories.routesFor(url.pathname) ?? {
      routes: accountRoutes,
      pathname: url.pathname,
    };
    const route = routes.find((candidate) => candidate.method === method && candidate.pattern.test(pathname));
    if (route === undefined) return undefined;
    const [, captured] = route.pattern.exec(pathname);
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
      if (error instanceof GitHubRefusal) return json(response, error.status, error.body);
      return reportUnanswered(response, `${label}: ${error.message}`, error.message);
    }
  };

  return {
    defaultRepository,
    checkout: repositories.example.checkout,
    token,
    login,
    handle,
    unanswered,
    person: inTurn((_at, person) => people.person(person)),
    ...repositories.verbs,
  };
};
