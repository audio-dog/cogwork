import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

const client = `
const answers = await Promise.all(
  JSON.parse(process.argv[1]).map(({ url, ...options }) =>
    fetch(url, options).then(
      async (response) => ({ status: response.status, body: await response.text() }),
      () => "no answer",
    ),
  ),
);
process.stdout.write(JSON.stringify(answers));
`;

/**
 * Sends requests from a new Node process, which reads the variables of the proxy at its start as the app does.
 *
 * @param {Record<string, string | undefined>} environment
 * @param {ReadonlyArray<{ url: string, method?: string, headers?: Record<string, string>, body?: string }>} requests
 * @returns {Promise<ReadonlyArray<{ status: number, body: string } | "no answer">>}
 */
export const sendRequests = async (environment, requests) => {
  const { stdout } = await run(
    process.execPath,
    ["--input-type=module", "--eval", client, JSON.stringify(requests)],
    { env: environment, timeout: 30_000 },
  );
  return JSON.parse(stdout);
};
