import { GitHubRefusal } from "./fake-github-repository.mjs";

const credentials = /^(?:Bearer|token) (.+)$/i;
const readMethods = ["GET", "HEAD"];
const postsOfReaders = /^\/(?:issues|(?:issues|pulls)\/\d+\/comments)$/;
const mutationOfWriters = /^\s*mutation\b(?![^{]*\{\s*addComment\b)/;
const writeRefusal = "Must have write access to the repository.";

export const makeRequests = () => {
  const requests = [];

  /**
   * @param {import("node:http").IncomingMessage} request
   * @param {URL} url
   */
  const record = ({ method, headers }, url) => {
    const [, token] = credentials.exec(headers.authorization ?? "") ?? [];
    requests.push({ method, path: `${url.pathname}${url.search}`, token });
    return token;
  };

  return { record, requests: () => [...requests] };
};

/**
 * @param {object} request
 * @param {string} request.method
 * @param {string} request.pathname The path after `/repos/<owner>/<name>`.
 */
export const requireWriteForChange = ({ method, pathname }, hasWrite) => {
  const isOpenToReaders =
    readMethods.includes(method) || (method === "POST" && postsOfReaders.test(pathname));
  if (hasWrite || isOpenToReaders) return;
  throw new GitHubRefusal(writeRefusal, { status: 403, answer: { message: writeRefusal } });
};

export const requireWriteForMutation = (query, hasWrite) => {
  if (hasWrite || !mutationOfWriters.test(query)) return;
  throw new GitHubRefusal(writeRefusal, {
    status: 200,
    answer: { errors: [{ type: "FORBIDDEN", message: writeRefusal }] },
  });
};
