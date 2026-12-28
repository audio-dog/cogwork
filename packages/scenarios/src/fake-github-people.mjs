import { GitHubRefusal, onRepository } from "./fake-github-repository.mjs";

const associations = { write: "MEMBER", read: "NONE" };

/** @param {string} login The account of the instance. */
export const makePeople = (login) => {
  const accounts = new Map([[login, { login, permission: "write", type: "User" }]]);

  const person = ({ login: added, permission = "write", type = "User" }) => {
    if (accounts.has(added)) throw new Error(`The fake GitHub has the account \`${added}\` already`);
    accounts.set(added, { login: added, permission, type });
    return { login: added };
  };
  const requireAccount = (given) => {
    if (!accounts.has(given))
      throw new Error(`The fake GitHub has no account \`${given}\`. Add it with \`github.person\`.`);
    return given;
  };
  const userJson = (given) => {
    const { type } = accounts.get(given);
    return { login: given, type };
  };
  const associationOf = (given) => (given === login ? "OWNER" : associations[accounts.get(given).permission]);

  const permissionJson = (given) => {
    const account = accounts.get(given);
    if (account === undefined)
      throw new GitHubRefusal(`The fake GitHub has no account \`${given}\``, {
        status: 404,
        answer: `${given} is not a user`,
      });
    return { permission: account.permission, user: userJson(given) };
  };
  const peopleWithWrite = () =>
    accounts
      .values()
      .filter(({ permission, type }) => type === "User" && permission === "write")
      .map((account) => userJson(account.login))
      .toArray();

  const routes = [
    {
      method: "GET",
      pattern: onRepository(/\/collaborators\/([^/]+)\/permission/),
      answer: (_url, _body, given) => permissionJson(given),
    },
    { method: "GET", pattern: onRepository(/\/(?:assignees|collaborators)/), answer: peopleWithWrite },
  ];

  return { login, person, requireAccount, userJson, associationOf, routes };
};
