import { writeText } from "./fake-github-commits.mjs";
import { isPullRequest } from "./fake-github-issues.mjs";
import { GitHubRefusal, onRepository } from "./fake-github-repository.mjs";
import { makeStacks } from "./fake-github-stacks.mjs";
import { gitOf } from "./instance-git.mjs";

const noPages = { hasNextPage: false, endCursor: null };
const pullAlias = /(\w+): pullRequest\(number: \$(\w+)\)/g;

const isMerged = (pull) => pull.mergeCommit !== null;
const pullStateOf = (pull) => (isMerged(pull) ? "merged" : pull.state);
const isOpen = ({ state }) => state === "open";

const refusal = (message, cause) =>
  new GitHubRefusal(message, { status: 405, answer: "Pull Request is not mergeable", cause });

const stateFilter = (url) => {
  const state = url.searchParams.get("state") ?? "open";
  return (pull) => state === "all" || state === pull.state;
};

const pullStateNode = (pull) => ({
  number: pull.number,
  state: pullStateOf(pull).toUpperCase(),
  headRefName: pull.head,
  baseRefName: pull.base,
  mergedAt: pull.mergedAt,
  mergeCommit: isMerged(pull) ? { oid: pull.mergeCommit } : null,
});

const mergeStateJson = ({ hasConflict }) => ({
  mergeable: !hasConflict,
  mergeable_state: hasConflict ? "dirty" : "clean",
});

const bodyOf = (body, closes) => (closes === undefined ? body : `${body}\n\nCloses #${closes}`.trimStart());

/**
 * The pull requests of one repository. `checkout` is the folder of its clone, and a repository that Cogwork made has
 * none.
 */
export const makePullRequests = ({
  repository,
  people,
  issues,
  commits,
  inTurn,
  nextId,
  home,
  remote,
  checkout,
}) => {
  const git = gitOf(home);
  const [owner] = repository.split("/");
  const stacks = makeStacks();

  const readPulls = () => {
    const tips = commits.tips();
    const all = [...issues.items.values()].filter(isPullRequest);
    for (const pull of all) pull.headSha = tips.get(pull.head) ?? pull.headSha;
    return all;
  };
  const pullOf = (number) => {
    if (!isPullRequest(issues.itemOf(number))) throw new Error(`#${number} is an issue, not a pull request`);
    return readPulls().find((pull) => pull.number === Number(number));
  };
  const openPullOf = (number) => {
    const pull = pullOf(number);
    if (!isOpen(pull)) throw refusal(`Pull request #${number} is ${pullStateOf(pull)} already`);
    return pull;
  };
  const firstChangedFile = async (pull) => {
    const base = isMerged(pull) ? `${pull.mergeCommit}^1` : `refs/heads/${pull.base}`;
    const changed = await git(remote, "diff", "--name-only", "-z", `${base}...${pull.headSha}`);
    const [file] = changed.split("\0");
    if (file === "") throw new Error(`Pull request #${pull.number} changes no file`);
    return file;
  };

  const commitInCheckout = async ({ title, branch, base, file }) => {
    await git(checkout, "fetch", "origin", base);
    await git(checkout, "switch", "--no-track", "-c", branch, "FETCH_HEAD");
    await writeText(checkout, file, `${title}\n`);
    await git(checkout, "add", file);
    await git(checkout, "commit", "-m", title);
    await git(checkout, "push", "origin", branch);
    await git(checkout, "switch", "main");
  };
  const commitOnNewBranch = async ({ at, title, branch, base, file, by }) => {
    if (checkout !== undefined) return commitInCheckout({ title, branch, base, file });
    const parent = await commits.tipOf(base);
    return commits.commit({ files: { [file]: `${title}\n` }, branch, parent, by, message: title, at });
  };
  const requireNewPull = async ({ branch, base }) => {
    const isSame = (pull) => isOpen(pull) && pull.head === branch && pull.base === base;
    if (readPulls().some(isSame))
      throw new Error(`The branch \`${branch}\` has an open pull request to \`${base}\` already`);
    const ahead = await git(remote, "rev-list", "--count", `refs/heads/${base}..refs/heads/${branch}`);
    if (ahead === "0")
      throw new Error(`The branch \`${branch}\` has no commit that \`${base}\` does not have`);
  };
  const baseAbove = (below) => {
    if (below === undefined) return "main";
    stacks.requireTop(below);
    return pullOf(below).head;
  };
  const open = async (at, { title, branch, body = "", by = people.login, closes, below }) => {
    people.requireAccount(by);
    if (closes !== undefined) issues.issueOf(closes);
    const base = baseAbove(below);
    const file = `${branch}.txt`;
    await ((await commits.hasBranch(branch))
      ? requireNewPull({ branch, base })
      : commitOnNewBranch({ at, title, branch, base, file, by }));
    const pull = issues.addItem({
      title,
      body: bodyOf(body, closes),
      by,
      at,
      head: branch,
      headSha: await commits.tipOf(branch),
      base,
      baseSha: await commits.tipOf(base),
      file,
      closes: closes ?? null,
      hasConflict: false,
      reviewComments: [],
      mergedAt: null,
      mergeCommit: null,
    });
    if (below !== undefined) stacks.place(pull.number, below);
    return { number: pull.number, title, head: branch, headSha: pull.headSha };
  };

  const mergedTreeOf = async (pull, base, head) => {
    try {
      return await git(remote, "merge-tree", "--write-tree", base, head);
    } catch (error) {
      // Git ends with the code 1 only for a conflict.
      if (error.cause?.code !== 1) throw error;
      throw refusal(`Pull request #${pull.number} has a conflict with ${pull.base}`, error);
    }
  };
  const merge = async (at, number) => {
    const pull = openPullOf(number);
    const base = await commits.tipOf(pull.base);
    const head = await commits.tipOf(pull.head);
    const tree = await mergedTreeOf(pull, base, head);
    const message = `Merge pull request #${pull.number} from ${owner}/${pull.head}`;
    const gitAtTime = gitOf(home, { GIT_AUTHOR_DATE: at, GIT_COMMITTER_DATE: at });
    const sha = await gitAtTime(remote, "commit-tree", tree, "-p", base, "-p", head, "-m", message);
    await git(remote, "update-ref", `refs/heads/${pull.base}`, sha, base);
    Object.assign(pull, { headSha: head, mergeCommit: sha, mergedAt: at });
    issues.closeItem(pull, people.login, at);
    if (pull.closes !== null) issues.closeItem(issues.itemOf(pull.closes), people.login, at);
    return { sha };
  };

  const pushCommit = async (at, number, { by = people.login, message = "A further change", files } = {}) => {
    people.requireAccount(by);
    const pull = pullOf(number);
    const change = files === undefined ? { files: { [pull.file]: `${message}\n` }, flag: "a" } : { files };
    const pushed = await commits.commit({
      ...change,
      branch: pull.head,
      parent: pull.headSha,
      by,
      message,
      at,
    });
    pull.updatedAt = at;
    return pushed;
  };
  const makeConflict = async (at, number) => {
    const pull = pullOf(number);
    const file = await firstChangedFile(pull);
    const committed = await commits.commit({
      files: { [file]: `The base changed this file after pull request #${number}.\n` },
      branch: pull.base,
      parent: await commits.tipOf(pull.base),
      by: people.login,
      message: `Change ${file}`,
      at,
    });
    pull.hasConflict = true;
    return committed;
  };
  const reviewComment = async (
    at,
    number,
    { body = "A review comment", by = people.login, path, line = 1 } = {},
  ) => {
    people.requireAccount(by);
    const pull = pullOf(number);
    const file = path ?? (await firstChangedFile(pull));
    pull.reviewComments.push({ id: nextId(), author: by, body, path: file, line, createdAt: at });
    pull.updatedAt = at;
  };

  const changes = {
    openPullRequest: open,
    mergePullRequest: merge,
    closePullRequest: (at, number) => issues.closeItem(openPullOf(number), people.login, at),
    pushCommit,
    makeConflict,
    reviewComment,
  };

  const headFilter = (url) => {
    const head = url.searchParams.get("head");
    return (pull) => head === null || head === `${owner}:${pull.head}`;
  };
  const closingReferences = (pull) => ({
    number: pull.number,
    closingIssuesReferences: {
      nodes: pull.closes === null ? [] : [{ number: pull.closes, repository: { nameWithOwner: repository } }],
    },
  });
  const pullReference = (pull) => ({
    source: { body: pull.body, merged: isMerged(pull), repository: { nameWithOwner: repository } },
  });

  const pullJson = (pull) => ({
    number: pull.number,
    title: pull.title,
    body: pull.body,
    html_url: `https://github.com/${repository}/pull/${pull.number}`,
    user: people.userJson(pull.author),
    draft: false,
    state: pull.state,
    merged: isMerged(pull),
    merged_at: pull.mergedAt,
    closed_at: pull.closedAt,
    head: { sha: pull.headSha, ref: pull.head, repo: { full_name: repository } },
    base: { sha: pull.baseSha, ref: pull.base },
    author_association: people.associationOf(pull.author),
    created_at: pull.createdAt,
    updated_at: pull.updatedAt,
    stack: stacks.positionJson(pull.number),
  });
  const reviewCommentJson = (comment) => ({
    ...issues.commentJson(comment),
    in_reply_to_id: null,
    subject_type: "line",
    path: comment.path,
    line: comment.line,
  });
  const reviewCommentsJson = (url, number) => {
    const comments = pullOf(number).reviewComments.map(reviewCommentJson);
    return url.searchParams.get("direction") === "desc" ? comments.reverse() : comments;
  };

  const answerEachPull =
    (nodeOf) =>
    ({ query, variables }) => {
      const nodes = new Map(readPulls().map((pull) => [pull.number, nodeOf(pull)]));
      return {
        data: {
          repository: Object.fromEntries(
            [...query.matchAll(pullAlias)].map(([, alias, variable]) => [
              alias,
              nodes.get(variables[variable]) ?? null,
            ]),
          ),
        },
      };
    };

  const graphqlAnswers = [
    {
      marker: "query ClosingReferences(",
      answer: () => ({
        data: {
          repository: {
            pullRequests: { pageInfo: noPages, nodes: readPulls().filter(isOpen).map(closingReferences) },
          },
        },
      }),
    },
    { marker: "query PullClosingReferences(", answer: answerEachPull(closingReferences) },
    { marker: "query PullStates(", answer: answerEachPull(pullStateNode) },
    {
      marker: "query IssuePullReferences(",
      answer: ({ variables }) => {
        const nodes = readPulls()
          .filter(({ closes }) => closes === variables.number)
          .map(pullReference);
        return { data: { repository: { issue: { timelineItems: { pageInfo: noPages, nodes } } } } };
      },
    },
  ];

  const routes = [
    {
      method: "GET",
      pattern: onRepository(/\/pulls/),
      answer: (url) => readPulls().filter(stateFilter(url)).filter(headFilter(url)).map(pullJson),
    },
    {
      method: "GET",
      pattern: onRepository(/\/pulls\/(\d+)/),
      answer: (_url, _body, number) => {
        const pull = pullOf(number);
        return { ...pullJson(pull), ...mergeStateJson(pull) };
      },
    },
    {
      method: "PUT",
      pattern: onRepository(/\/pulls\/(\d+)\/merge/),
      answer: async (_url, _body, number) => ({
        ...(await inTurn(merge)(number)),
        merged: true,
        message: "Pull Request successfully merged",
      }),
    },
    { method: "GET", pattern: onRepository(/\/pulls\/\d+\/reviews/), answer: () => [] },
    {
      method: "GET",
      pattern: onRepository(/\/pulls\/(\d+)\/comments/),
      answer: (url, _body, number) => reviewCommentsJson(url, number),
    },
    {
      method: "GET",
      pattern: onRepository(/\/pulls\/\d+\/requested_reviewers/),
      answer: () => ({ users: [] }),
    },
    ...stacks.routes,
  ];

  return { pullOf, changes, graphqlAnswers, routes };
};
