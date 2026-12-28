export const owner = "acme";
export const name = "example";
export const repository = `${owner}/${name}`;

/** @param {RegExp} suffix */
export const onRepository = (suffix) => new RegExp(`^/repos/${owner}/${name}${suffix.source}$`);

/** An answer of GitHub that refuses a request. The fake has that answer, so `unanswered` does not list the request. */
export class GitHubRefusal extends Error {
  /**
   * @param {string} message The text for the test that calls a verb.
   * @param {{ status: number, answer: string, cause?: unknown }} refusal `answer` is the text for a client of the API.
   */
  constructor(message, { status, answer, cause }) {
    super(message, { cause });
    this.status = status;
    this.answer = answer;
  }
}
