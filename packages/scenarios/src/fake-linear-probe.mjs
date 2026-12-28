import { Readable } from "node:stream";

/**
 * @typedef {object} LinearIssue
 * @property {string} id
 * @property {string} identifier
 * @property {string} title
 * @property {string} url
 * @property {{ name: string, type: string }} state
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * @typedef {object} LinearTeam
 * @property {string} id
 * @property {{ nodes: ReadonlyArray<LinearIssue> }} issues
 */

/**
 * @typedef {object} LinearAnswer
 * @property {object} viewer
 * @property {object} organization
 * @property {LinearIssue} issue
 * @property {LinearTeam} team
 * @property {{ nodes: ReadonlyArray<LinearTeam> }} teams
 */

/**
 * @param {import("node:http").RequestListener} handle
 * @param {string} key
 * @returns {(operation: string, variables?: object) => Promise<{ data: LinearAnswer, errors: ReadonlyArray<{ message: string }> }>}
 */
export const askOf = (handle, key) => async (operation, variables) => {
  const body = JSON.stringify({ query: `query ${operation} { __typename }`, variables });
  const request = Object.assign(Readable.from([Buffer.from(body)]), {
    method: "POST",
    url: "/graphql",
    headers: { authorization: key },
  });
  const { promise, resolve } = Promise.withResolvers();
  await handle(request, { writeHead: () => {}, end: resolve });
  return JSON.parse(await promise);
};
