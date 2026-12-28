/**
 * @param {RegExp} suffix The path of a request after `/repos/<owner>/<name>`.
 */
export const onRepository = (suffix) => new RegExp(`^${suffix.source}$`);

/** An answer of GitHub that refuses a request. The fake has that answer, so `unanswered` does not list the request. */
export class GitHubRefusal extends Error {
  /**
   * @param {string} message The text for the test that calls a verb.
   * @param {{ status: number, answer: object }} refusal `answer` is the body for a client of the API.
   */
  constructor(message, { status, answer }) {
    super(message);
    this.status = status;
    this.body = answer;
  }
}
