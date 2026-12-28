/**
 * @param {RegExp} suffix The path of a request after `/repos/<owner>/<name>`.
 */
export const onRepository = (suffix) => new RegExp(`^${suffix.source}$`);

/** An answer of GitHub that refuses a request. The fake has that answer, so `unanswered` does not list the request. */
export class GitHubRefusal extends Error {
  /**
   * @param {string} message The text for the test that calls a verb.
   * @param {{ status: number, answer: string, errors?: ReadonlyArray<object>, cause?: unknown }} refusal `answer` and
   *   `errors` are for a client of the API.
   */
  constructor(message, { status, answer, errors, cause }) {
    super(message, { cause });
    this.status = status;
    this.body = { message: answer, errors };
  }
}
