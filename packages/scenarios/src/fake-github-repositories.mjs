import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { makeChecks } from "./fake-github-checks.mjs";
import { makeCommits } from "./fake-github-commits.mjs";
import { makeIssues } from "./fake-github-issues.mjs";
import { makePullRequests } from "./fake-github-pull-requests.mjs";
import { GitHubRefusal } from "./fake-github-repository.mjs";
import { gitOf } from "./instance-git.mjs";

export const organization = "acme";
export const defaultRepository = `${organization}/example`;

const repositoryName = /^(?!\.{1,2}$)[\w.-]+$/;
const repositoryPath = /^\/repos\/([^/]+\/[^/]+)(.*)$/;

// GitHub, and the file system of macOS, read `Docs` and `docs` as one name.
const keyOf = (fullName) => fullName.toLowerCase();

const repositoryJson = ({ owner, name, visibility, fullName }) => ({
  name,
  full_name: fullName,
  private: visibility === "private",
  visibility,
  html_url: `https://github.com/${fullName}`,
  clone_url: `https://github.com/${fullName}.git`,
  ssh_url: `git@github.com:${fullName}.git`,
  default_branch: "main",
  owner: { login: owner },
});

const forEachVerb = (verbs, make) => Object.fromEntries(Object.keys(verbs).map((verb) => [verb, make(verb)]));

/**
 * The repositories of the fake GitHub. It starts with `acme/example`.
 *
 * @param {object} parts
 * @param {string} parts.remotes The folder that the `insteadOf` rule gives for `https://github.com/`.
 * @param {string} parts.projects The folder of the clones.
 * @param {string} parts.home
 * @param {ReturnType<typeof import("./fake-github-people.mjs").makePeople>} parts.people
 * @param {() => string} parts.isoNow
 * @param {(change: Function) => (...given: any[]) => Promise<any>} parts.inTurn
 */
export const makeRepositories = async ({ remotes, projects, home, people, isoNow, inTurn }) => {
  const git = gitOf(home);
  const repositories = new Map();
  const ids = { last: 0 };
  const nextId = () => {
    ids.last += 1;
    return ids.last;
  };

  const find = (fullName) => repositories.get(keyOf(fullName));
  const repositoryOf = (fullName) => {
    const repository = find(fullName);
    if (repository === undefined) throw new Error(`The fake GitHub has no repository \`${fullName}\``);
    return repository;
  };
  const requireNewName = (owner, name) => {
    if (!repositoryName.test(name))
      throw new Error(`A repository cannot have the name ${JSON.stringify(name)}. Give the short name.`);
    if (find(`${owner}/${name}`) === undefined) return;
    throw new GitHubRefusal(`The fake GitHub has the repository \`${owner}/${name}\` already`, {
      status: 422,
      answer: {
        message: "Repository creation failed.",
        errors: [
          {
            resource: "Repository",
            code: "custom",
            field: "name",
            message: "name already exists on this account",
          },
        ],
      },
    });
  };

  const makeClone = async ({ checkout, fullName, name }) => {
    await mkdir(checkout, { recursive: true });
    await git(checkout, "init");
    await writeFile(path.join(checkout, "README.md"), `# ${name}\n`);
    await git(checkout, "add", "README.md");
    await git(checkout, "commit", "-m", "Initial commit");
    await git(checkout, "remote", "add", "origin", `https://github.com/${fullName}.git`);
    await git(checkout, "push", "origin", "main");
  };
  const add = async ({ owner, name, visibility, checkout }) => {
    requireNewName(owner, name);
    const fullName = `${owner}/${name}`;
    const remote = path.join(remotes, `${fullName}.git`);
    await git(remotes, "init", "--bare", remote);
    const commits = await makeCommits({ home, remote, worktree: path.join(remotes, "commits", fullName) });
    if (checkout !== undefined) await makeClone({ checkout, fullName, name });

    const peopleHere = people.ofRepository(owner);
    const issues = makeIssues({ repository: fullName, people: peopleHere, isoNow, nextId });
    const pullRequests = makePullRequests({
      repository: fullName,
      people: peopleHere,
      issues,
      commits,
      isoNow,
      inTurn,
      nextId,
      home,
      remote,
      checkout,
    });
    const checks = makeChecks({ pullOf: pullRequests.pullOf, isoNow, nextId });
    const repository = {
      owner,
      name,
      fullName,
      visibility,
      remote,
      checkout,
      queuedVerbs: { ...issues.queuedVerbs, ...pullRequests.queuedVerbs },
      directVerbs: { ...issues.directVerbs, ...checks.directVerbs },
      graphqlAnswers: pullRequests.graphqlAnswers,
      hasWrite: peopleHere.hasWrite,
      routes: [peopleHere, issues, pullRequests, commits, checks].flatMap(({ routes }) => routes),
    };
    repositories.set(keyOf(fullName), repository);
    return repository;
  };
  const addWithClone = (name) =>
    add({ owner: organization, name, visibility: "private", checkout: path.join(projects, name) });

  const example = await addWithClone("example");

  // Each verb takes the key `repository` in its last argument.
  const repositoryOfCall = (given) => repositoryOf(given.at(-1)?.repository ?? defaultRepository);
  const verbs = {
    ...forEachVerb(example.queuedVerbs, (verb) =>
      inTurn((at, ...given) => repositoryOfCall(given).queuedVerbs[verb](at, ...given)),
    ),
    ...forEachVerb(
      example.directVerbs,
      (verb) =>
        (...given) =>
          repositoryOfCall(given).directVerbs[verb](...given),
    ),
    repository: inTurn(async (_at, name) => {
      const { fullName, checkout } = await addWithClone(name);
      return { repository: fullName, checkout };
    }),
    repositories: () =>
      [...repositories.values()].map(({ fullName, visibility }) => ({ name: fullName, visibility })),
    remote: (name) => repositoryOf(name.includes("/") ? name : `${organization}/${name}`).remote,
  };

  const routes = [
    {
      method: "POST",
      pattern: /^\/user\/repos$/,
      answer: inTurn(async (_at, _url, { name = "", private: isPrivate = false }, _captured, by) =>
        repositoryJson(await add({ owner: by, name, visibility: isPrivate ? "private" : "public" })),
      ),
    },
  ];
  const routesFor = (pathname) => {
    const [, fullName = "", suffix] = repositoryPath.exec(pathname) ?? [];
    const repository = find(fullName);
    return repository && { ...repository, pathname: suffix };
  };

  return { example, verbs, routes, routesFor, find };
};
