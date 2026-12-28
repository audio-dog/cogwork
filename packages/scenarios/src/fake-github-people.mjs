import { GitHubRefusal, onRepository } from "./fake-github-repository.mjs";

const associations = { write: "MEMBER", read: "NONE" };

/** @param {{ login: string, token: string }} instanceAccount */
export const makePeople = ({ login, token }) => {
  const accounts = new Map([[login, { login, token, permission: "write", type: "User" }]]);

  const loginOf = (given) =>
    given === undefined ? undefined : accounts.values().find((account) => account.token === given)?.login;
  const person = ({ login: added, permission = "write", type = "User", token: ownToken }) => {
    if (accounts.has(added)) throw new Error(`The fake GitHub has the account \`${added}\` already`);
    const holder = loginOf(ownToken);
    if (holder !== undefined)
      throw new Error(`The account \`${holder}\` has the token of \`${added}\` already`);
    accounts.set(added, { login: added, permission, type, token: ownToken });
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
  const hasWrite = (given) => accounts.get(given).permission === "write";

  /** @param {string} owner The login of the account or the organization that has the repository. */
  const ofRepository = (owner) => {
    const permissionOf = (account) => (account.login === owner ? "write" : account.permission);
    const associationOf = (given) =>
      [login, owner].includes(given) ? "OWNER" : associations[accounts.get(given).permission];

    const permissionJson = (given) => {
      const account = accounts.get(given);
      if (account === undefined)
        throw new GitHubRefusal(`The fake GitHub has no account \`${given}\``, {
          status: 404,
          answer: { message: `${given} is not a user` },
        });
      return { permission: permissionOf(account), user: userJson(given) };
    };
    const peopleWithWrite = () =>
      accounts
        .values()
        .filter((account) => account.type === "User" && permissionOf(account) === "write")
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

    return {
      login,
      requireAccount,
      userJson,
      associationOf,
      hasWrite: (given) => permissionOf(accounts.get(given)) === "write",
      routes,
    };
  };

  return { person, loginOf, hasWrite, ofRepository };
};
