import { onRepository } from "./fake-github-repository.mjs";

export const isPullRequest = (item) => item.head !== undefined;

const issueFilters = [
  (item, query) => ["all", item.state].includes(query.get("state") ?? "open"),
  (item, query) => (query.get("labels")?.split(",") ?? []).every((label) => item.labels.includes(label)),
  (item, query) => !query.has("since") || Date.parse(item.updatedAt) >= Date.parse(query.get("since")),
];

/**
 * The issues of one repository, and the parts that a pull request has as an issue: its number, labels,
 * assignees, comments and events.
 */
export const makeIssues = ({ repository, people, isoNow, nextId }) => {
  const items = new Map();

  const itemOf = (number) => {
    const item = items.get(Number(number));
    if (item === undefined) throw new Error(`The fake GitHub has no issue or pull request #${number}`);
    return item;
  };
  const issueOf = (number) => {
    const item = itemOf(number);
    if (isPullRequest(item)) throw new Error(`#${number} is a pull request, not an issue`);
    return item;
  };

  const record = (item, { event, by, at, ...detail }) => {
    item.events.push({
      id: nextId(),
      event,
      actor: people.userJson(by),
      created_at: at,
      ...detail,
    });
    item.updatedAt = at;
  };
  const label = (item, name, by, at) => {
    if (item.labels.includes(name)) return;
    item.labels.push(name);
    record(item, { event: "labeled", by, at, label: { name } });
  };
  const assign = (item, login, by, at) => {
    if (item.assignees.includes(login)) return;
    item.assignees.push(login);
    record(item, { event: "assigned", by, at, assignee: { login } });
  };
  const closeItem = (item, by, at) => {
    if (item.state === "closed") return;
    Object.assign(item, { state: "closed", closedAt: at });
    record(item, { event: "closed", by, at });
  };
  const newNumber = (given = Math.max(0, ...items.keys()) + 1) => {
    if (!Number.isSafeInteger(given) || given < 1)
      throw new Error(`An issue or a pull request cannot have the number ${JSON.stringify(given)}`);
    if (items.has(given)) throw new Error(`The fake GitHub has an issue or pull request #${given} already`);
    return given;
  };
  const addItem = ({ number, title, body, by, at, ...parts }) => {
    const item = {
      number,
      title,
      body,
      author: by,
      state: "open",
      labels: [],
      assignees: [],
      blockedBy: [],
      comments: [],
      events: [],
      createdAt: at,
      updatedAt: at,
      closedAt: null,
      ...parts,
    };
    items.set(item.number, item);
    return item;
  };
  const addComment = (number, { author = people.login, body }) => {
    const item = itemOf(number);
    const createdAt = isoNow();
    const comment = { id: nextId(), author: people.requireAccount(author), body, createdAt };
    item.comments.push(comment);
    item.updatedAt = createdAt;
    return comment;
  };

  const openIssue = (
    at,
    { number, title, body = "", labels = [], assignees = [], blockedBy = [], by = people.login },
  ) => {
    [by, ...assignees].forEach(people.requireAccount);
    blockedBy.forEach(issueOf);
    const issue = addItem({ number: newNumber(number), title, body, by, at, blockedBy });
    for (const name of labels) label(issue, name, by, at);
    for (const login of assignees) assign(issue, login, by, at);
    return { number: issue.number, title };
  };

  const queuedVerbs = {
    openIssue,
    closeIssue: (at, number, { by = people.login } = {}) =>
      closeItem(issueOf(number), people.requireAccount(by), at),
    addLabel: (at, number, name, { by = people.login } = {}) =>
      label(itemOf(number), name, people.requireAccount(by), at),
    assign: (at, number, login) => assign(itemOf(number), people.requireAccount(login), people.login, at),
  };
  const directVerbs = {
    comment: (number, comment) => {
      addComment(number, comment);
    },
    comments: (number) => itemOf(number).comments.map(({ author, body }) => ({ author, body })),
  };

  const issueJson = (item) => ({
    node_id: `I_${repository}_${item.number}`,
    number: item.number,
    title: item.title,
    body: item.body,
    html_url: `https://github.com/${repository}/${isPullRequest(item) ? "pull" : "issues"}/${item.number}`,
    labels: item.labels.map((name) => ({ name })),
    assignees: item.assignees.map(people.userJson),
    state: item.state,
    created_at: item.createdAt,
    updated_at: item.updatedAt,
    user: people.userJson(item.author),
    author_association: people.associationOf(item.author),
    issue_dependencies_summary: {
      blocked_by: item.blockedBy.filter((number) => itemOf(number).state === "open").length,
    },
    pull_request: isPullRequest(item) ? {} : undefined,
  });
  const blockerJson = (number) => ({
    number,
    state: itemOf(number).state,
    repository_url: `https://api.github.com/repos/${repository}`,
  });
  const commentJson = (comment) => ({
    id: comment.id,
    body: comment.body,
    created_at: comment.createdAt,
    author_association: people.associationOf(comment.author),
    user: people.userJson(comment.author),
  });
  const labelNames = () => new Set([...items.values()].flatMap(({ labels }) => labels));

  const routes = [
    {
      method: "GET",
      pattern: onRepository(/\/issues/),
      answer: ({ searchParams }) =>
        items
          .values()
          .filter((item) => issueFilters.every((holds) => holds(item, searchParams)))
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
      answer: (_url, { body }, number, by) => commentJson(addComment(number, { author: by, body })),
    },
    {
      method: "GET",
      pattern: onRepository(/\/issues\/(\d+)\/events/),
      answer: (_url, _body, number) => itemOf(number).events,
    },
    {
      method: "GET",
      pattern: onRepository(/\/issues\/(\d+)\/dependencies\/blocked_by/),
      answer: (_url, _body, number) => itemOf(number).blockedBy.map(blockerJson),
    },
    {
      method: "GET",
      pattern: onRepository(/\/labels/),
      answer: () => [...labelNames()].map((name) => ({ name })),
    },
  ];

  return {
    items,
    itemOf,
    issueOf,
    newNumber,
    addItem,
    closeItem,
    commentJson,
    queuedVerbs,
    directVerbs,
    routes,
  };
};
