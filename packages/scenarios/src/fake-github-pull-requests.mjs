import { writeText } from "./fake-github-commits.mjs";
import { isPullRequest } from "./fake-github-issues.mjs";
import { GitHubRefusal, onRepository, owner, repository } from "./fake-github-repository.mjs";
import { makeStacks } from "./fake-github-stacks.mjs";
import { gitOf } from "./instance-git.mjs";

const noPages = { hasNextPage: false, endCursor: null };
const pullAlias = /(\w+): pullRequest\(number: \$(\w+)\)/g;

const isMerged = (pull) => pull.mergeCommit !== null;
const pullStateOf = (pull) => (isMerged(pull) ? "merged" : pull.state);
const isOpen = ({ state }) => state === "open";

const refusal = (message, cause) =>
  new GitHubRefusal(message, { status: 405, answer: "Pull Request is not mergeable", cause });

const headFilter = (url) => {
  const head = url.searchParams.get("head");
  return (pull) => head === null || head === `${owner}:${pull.head}`;
};

const stateFilter = (url) => {
  const state = url.searchParams.get("state") ?? "open";
  return (pull) => state === "all" || state === pull.state;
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

export const makePullRequests = ({ people, issues, commits, inTurn, home, remote, checkout }) => {
  const git = gitOf(home);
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
    await commitInCheckout({ title, branch, base, file });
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
  const mergePullRequest = inTurn(merge);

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
    const id = issues.nextCommentId();
    pull.reviewComments.push({ id, author: by, body, path: file, line, createdAt: at });
    pull.updatedAt = at;
  };

  const verbs = {
    openPullRequest: inTurn(open),
    mergePullRequest,
    closePullRequest: inTurn((at, number) => issues.closeItem(openPullOf(number), people.login, at)),
    pushCommit: inTurn(pushCommit),
    makeConflict: inTurn(makeConflict),
    reviewComment: inTurn(reviewComment),
  };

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
        ...(await mergePullRequest(number)),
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

  return { pullOf, verbs, graphqlAnswers, routes };
};
