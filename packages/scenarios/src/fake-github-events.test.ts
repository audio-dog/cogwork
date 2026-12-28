import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import {
  acquireFakeGitHub,
  acquirePeople,
  bot,
  checkRejection,
  instanceAccount,
  reader,
  writer,
} from "./acquire-fake-github.ts";
import { clockFileOf, writeOffset } from "./clock.mjs";
import { makeFakeGitHub } from "./fake-github.mjs";

const api = "/repos/acme/example";
const hour = 3_600_000;

const accounts = [
  { user: instanceAccount, permission: "write", association: "OWNER" },
  { user: writer, permission: "write", association: "MEMBER" },
  { user: reader, permission: "read", association: "NONE" },
  { user: bot, permission: "write", association: "MEMBER" },
];

type Setup = Effect.Success<ReturnType<typeof acquirePeople>>;

const checkAuthor = Effect.fn("checkAuthor")(function* (
  { github, read }: Setup,
  { user, association }: (typeof accounts)[number],
) {
  const by = user.login;
  const author = { user, author_association: association };
  const issue = yield* Effect.promise(() => github.openIssue({ title: `From ${by}`, by }));
  const branch = `from-${user.type}-${association}`;
  const pull = yield* Effect.promise(() => github.openPullRequest({ title: "A change", branch, by }));
  github.comment(issue.number, { author: by, body: "A comment" });
  yield* Effect.promise(() => github.reviewComment(pull.number, { by, body: "A finding" }));

  assert.containSubset(yield* read(`/issues/${issue.number}`), { title: `From ${by}`, body: "", ...author });
  assert.containSubset(yield* read(`/pulls/${pull.number}`), author);
  assert.containSubset(yield* read(`/issues/${issue.number}/comments`), [{ body: "A comment", ...author }]);
  assert.containSubset(yield* read(`/pulls/${pull.number}/comments`), [{ body: "A finding", ...author }]);
});

const eventsOf = Effect.fn("eventsOf")(function* ({ read }: Setup, number: number) {
  const events: ReadonlyArray<{ readonly id: number; readonly created_at: string }> = yield* read(
    `/issues/${number}/events`,
  );
  assert.strictEqual(new Set(events.map(({ id }) => id)).size, events.length);
  return events.map(({ id: _id, created_at: _createdAt, ...event }) => event);
});

const numbersOf = (items: ReadonlyArray<{ readonly number: number }>) => items.map(({ number }) => number);

const closingFields = "number closingIssuesReferences(first: 100) { nodes { number } }";

describe("the people and the events of the fake GitHub", { timeout: 30_000 }, () => {
  it.live("[AS-2325] gives each account its permission, its type and its association", () =>
    Effect.gen(function* () {
      const setup = yield* acquirePeople(makeFakeGitHub);
      const { github, ask, read } = setup;
      assert.strictEqual(github.login, instanceAccount.login);
      for (const account of accounts) {
        const { user, permission } = account;
        assert.deepStrictEqual(yield* read(`/collaborators/${encodeURIComponent(user.login)}/permission`), {
          permission,
          user,
        });
        yield* checkAuthor(setup, account);
      }
      assert.deepStrictEqual(yield* ask(`${api}/collaborators/eve/permission`), {
        status: 404,
        body: { message: "eve is not a user" },
      });
      assert.deepStrictEqual(yield* read("/assignees?per_page=100&page=1"), [instanceAccount, writer]);
      assert.deepStrictEqual(yield* read("/collaborators?affiliation=all"), [instanceAccount, writer]);
      assert.deepStrictEqual(github.unanswered, []);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live(
    "[AS-2325] rejects an account that `person` did not add, and a login and a number that it cannot take",
    () =>
      Effect.gen(function* () {
        const { github, open, read } = yield* acquirePeople(makeFakeGitHub);
        const pull = yield* open("change");
        const { number: issue } = yield* Effect.promise(() => github.openIssue({ title: "An issue" }));
        const noAccount = "The fake GitHub has no account `eve`. Add it with `github.person`.";
        const noItem = "The fake GitHub has no issue or pull request #99";
        const by = "eve";
        const refusals = [
          ...[
            () => github.openIssue({ title: "No", by }),
            () => github.openIssue({ title: "No", assignees: [by] }),
            () => github.closeIssue(issue, { by }),
            () => github.addLabel(issue, "bug", { by }),
            () => github.assign(issue, by),
            () => github.openPullRequest({ title: "No", branch: "no", by }),
            () => github.reviewComment(pull.number, { by }),
            () => github.pushCommit(pull.number, { by }),
            () => Promise.resolve(github.comment(issue, { author: by, body: "No" })),
          ].map((start) => ({ start, message: noAccount })),
          ...[
            () => github.openIssue({ title: "No", blockedBy: [99] }),
            () => github.closeIssue(99),
            () => github.addLabel(99, "bug"),
            () => github.assign(99, writer.login),
            () => github.openPullRequest({ title: "No", branch: "no", closes: 99 }),
            () => github.openPullRequest({ title: "No", branch: "no", below: 99 }),
            () => github.reviewComment(99),
            () => github.pushCommit(99),
            () => github.makeConflict(99),
          ].map((start) => ({ start, message: noItem })),
          {
            start: () => github.person({ login: instanceAccount.login }),
            message: "The fake GitHub has the account `cogwork-scenario` already",
          },
          {
            start: () => github.closeIssue(pull.number),
            message: `#${pull.number} is a pull request, not an issue`,
          },
          {
            start: () => github.pushCommit(issue),
            message: `#${issue} is an issue, not a pull request`,
          },
        ];
        for (const { start, message } of refusals) yield* checkRejection<unknown>(start, message);
        assert.deepStrictEqual(numbersOf(yield* read("/issues?state=all")), [pull.number, issue]);
      }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2325] gives the person of each label, assignee and close, and the open blockers", () =>
    Effect.gen(function* () {
      const setup = yield* acquirePeople(makeFakeGitHub);
      const { folder, github, open, read } = setup;
      const blocker = yield* Effect.promise(() => github.openIssue({ title: "The blocker" }));
      const blocked = yield* Effect.promise(() =>
        github.openIssue({
          title: "The blocked issue",
          body: "The text",
          labels: ["bug", "ready"],
          assignees: [writer.login],
          blockedBy: [blocker.number],
          by: reader.login,
        }),
      );
      assert.deepStrictEqual(blocked, { number: 2, title: "The blocked issue" });
      const pull = yield* open("change");
      yield* Effect.promise(() => github.addLabel(blocked.number, "urgent", { by: bot.login }));
      yield* Effect.promise(() => github.addLabel(blocked.number, "bug", { by: writer.login }));
      yield* Effect.promise(() => github.addLabel(pull.number, "ready"));
      yield* Effect.promise(() => github.assign(blocked.number, reader.login));

      const blockedPath = `/issues/${blocked.number}`;
      const blockers = (state: string) => [
        { number: blocker.number, state, repository_url: `https://api.github.com${api}` },
      ];
      assert.containSubset(yield* read(blockedPath), {
        body: "The text",
        state: "open",
        labels: [{ name: "bug" }, { name: "ready" }, { name: "urgent" }],
        assignees: [writer, reader],
        issue_dependencies_summary: { blocked_by: 1 },
      });
      assert.deepStrictEqual(yield* read(`${blockedPath}/dependencies/blocked_by`), blockers("open"));

      writeOffset(clockFileOf(folder), 5 * hour);
      yield* Effect.promise(() => github.closeIssue(blocker.number, { by: writer.login }));
      yield* Effect.promise(() => github.closeIssue(blocker.number, { by: reader.login }));
      const closed = yield* read(`/issues/${blocker.number}`);
      assert.strictEqual(closed.state, "closed");
      assert.containSubset(yield* read(blockedPath), { issue_dependencies_summary: { blocked_by: 0 } });
      assert.deepStrictEqual(yield* read(`${blockedPath}/dependencies/blocked_by`), blockers("closed"));

      assert.deepStrictEqual(yield* eventsOf(setup, blocked.number), [
        { event: "labeled", actor: reader, label: { name: "bug" } },
        { event: "labeled", actor: reader, label: { name: "ready" } },
        { event: "assigned", actor: reader, assignee: { login: writer.login } },
        { event: "labeled", actor: bot, label: { name: "urgent" } },
        { event: "assigned", actor: instanceAccount, assignee: { login: reader.login } },
      ]);
      assert.deepStrictEqual(yield* eventsOf(setup, pull.number), [
        { event: "labeled", actor: instanceAccount, label: { name: "ready" } },
      ]);
      assert.deepStrictEqual(yield* eventsOf(setup, blocker.number), [{ event: "closed", actor: writer }]);
      const [closeEvent] = yield* read(`/issues/${blocker.number}/events`);
      assert.strictEqual(closeEvent.created_at, closed.updated_at);
      assert.deepStrictEqual(yield* read("/labels?per_page=100&page=1"), [
        { name: "bug" },
        { name: "ready" },
        { name: "urgent" },
      ]);

      const lists = [
        { query: "", numbers: [blocked.number, pull.number] },
        { query: "?state=all", numbers: [blocker.number, blocked.number, pull.number] },
        { query: "?state=open&labels=bug,ready", numbers: [blocked.number] },
        { query: `?state=all&since=${closed.updated_at}`, numbers: [blocker.number] },
      ];
      for (const { query, numbers } of lists)
        assert.deepStrictEqual(numbersOf(yield* read(`/issues${query}`)), numbers);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2325] links a pull request to the issue that it closes, and a merge closes the issue", () =>
    Effect.gen(function* () {
      const setup = yield* acquireFakeGitHub(makeFakeGitHub);
      const { github, ask, open, read } = setup;
      const query = (text: string, variables: Readonly<Record<string, number>> = {}) =>
        Effect.map(
          ask("/graphql", {
            method: "POST",
            body: { query: text, variables: { owner: "acme", name: "example", ...variables } },
          }),
          ({ body: answer }) => answer.data.repository,
        );
      const { number: issue } = yield* Effect.promise(() => github.openIssue({ title: "A bug" }));
      const other = yield* open("other");
      const pull = yield* Effect.promise(() =>
        github.openPullRequest({ title: "The fix", branch: "fix", body: "The text", closes: issue }),
      );
      const body = `The text\n\nCloses #${issue}`;
      assert.strictEqual((yield* read(`/pulls/${pull.number}`)).body, body);

      const repository = { nameWithOwner: "acme/example" };
      const linked = {
        number: pull.number,
        closingIssuesReferences: { nodes: [{ number: issue, repository }] },
      };
      const unlinked = { number: other.number, closingIssuesReferences: { nodes: [] } };
      const all = yield* query(`query ClosingReferences($owner: String!) { ${closingFields} }`);
      assert.deepStrictEqual(all.pullRequests.nodes, [unlinked, linked]);
      const one = yield* query(
        `query PullClosingReferences($number0: Int!) { pull0: pullRequest(number: $number0) { ${closingFields} } }`,
        { number0: pull.number },
      );
      assert.deepStrictEqual(one, { pull0: linked });

      const references = (number: number) =>
        Effect.map(
          query("query IssuePullReferences($number: Int!) { issue(number: $number) }", { number }),
          (found) => found.issue.timelineItems.nodes,
        );
      assert.deepStrictEqual(yield* references(issue), [{ source: { body, merged: false, repository } }]);
      assert.deepStrictEqual(yield* references(other.number), []);

      yield* Effect.promise(() => github.mergePullRequest(pull.number));
      assert.deepStrictEqual(yield* references(issue), [{ source: { body, merged: true, repository } }]);
      assert.strictEqual((yield* read(`/issues/${issue}`)).state, "closed");
      for (const number of [issue, pull.number])
        assert.deepStrictEqual(yield* eventsOf(setup, number), [{ event: "closed", actor: instanceAccount }]);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2325] gives the review comments with the newest first", () =>
    Effect.gen(function* () {
      const { github, open, read } = yield* acquirePeople(makeFakeGitHub);
      const { number } = yield* open("change");
      yield* Effect.promise(() => github.reviewComment(number, { body: "First", by: bot.login }));
      yield* Effect.promise(() =>
        github.reviewComment(number, { body: "Second", by: writer.login, path: "README.md", line: 7 }),
      );
      const newest = yield* read(`/pulls/${number}/comments?sort=created&direction=desc`);
      const [second, first] = newest;
      const inLine = { in_reply_to_id: null, subject_type: "line" };
      assert.deepStrictEqual(newest, [
        {
          ...inLine,
          id: second.id,
          created_at: second.created_at,
          body: "Second",
          user: writer,
          author_association: "MEMBER",
          path: "README.md",
          line: 7,
        },
        {
          ...inLine,
          id: first.id,
          created_at: first.created_at,
          body: "First",
          user: bot,
          author_association: "MEMBER",
          path: "change.txt",
          line: 1,
        },
      ]);
      assert.isAbove(second.id, first.id);
      assert.deepStrictEqual(yield* read(`/pulls/${number}/comments`), [first, second]);

      yield* Effect.promise(() => github.mergePullRequest(number));
      yield* Effect.promise(() => github.reviewComment(number));
      const [afterMerge] = yield* read(`/pulls/${number}/comments?sort=created&direction=desc`);
      assert.containSubset(afterMerge, { user: instanceAccount, path: "change.txt", line: 1 });
    }).pipe(Effect.provide(NodeServices.layer)),
  );
});
