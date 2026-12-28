import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const scenarios = path.resolve(import.meta.dirname, "..");
const playwright = path.join(scenarios, "node_modules/.bin/playwright");

const moduleUrl = (file) => JSON.stringify(new URL(file, import.meta.url).href);

const config = `
export default {
  testMatch: "*.scenario.mjs",
  outputDir: "test-results",
  reporter: "json",
  retries: 0,
  timeout: 60_000,
};
`;

const abilityFile = `
import { ability } from ${moduleUrl("./ability.mjs")};
import { sendRequests } from ${moduleUrl("./proxy-requests.mjs")};
import { readMainProcess } from ${moduleUrl("./start-cogwork-probe.mjs")};

export default ability({
  verbs: (context) => ({
    sendRequestsWithNoAnswer: async () => {
      const { environment } = await readMainProcess(context.app);
      await sendRequests(environment, [
        { url: "https://provider.invalid/" },
        {
          url: "https://api.github.com/not-there",
          headers: { authorization: "Bearer " + environment.GITHUB_TOKEN },
        },
      ]);
    },
  }),
});
`;

const scenarioOf = (abilityFolder) => `
import { expect, test } from ${JSON.stringify(path.join(import.meta.dirname, "cogwork.mjs"))};

test.use({ cogworkOptions: { abilityFolder: ${JSON.stringify(abilityFolder)} } });

test("A Scenario that fails", async ({ cogwork }) => {
  await cogwork.sendRequestsWithNoAnswer();
  expect("passed").toBe("failed");
});
`;

const runPlaywright = async (folder) => {
  const reportFile = path.join(folder, "report.json");
  const child = spawn(playwright, ["test", "--config", path.join(folder, "playwright.config.mjs")], {
    cwd: scenarios,
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_FILE: reportFile },
    stdio: ["ignore", "inherit", "inherit"],
    timeout: 90_000,
    // Playwright closes the app and removes the instance after a SIGINT, and not after a SIGTERM.
    killSignal: "SIGINT",
  });
  const [exitCode] = await once(child, "close");
  const [{ specs }] = JSON.parse(await readFile(reportFile, "utf8")).suites;
  const [{ attachments }] = specs[0].tests[0].results;
  const network = attachments.find(({ name }) => name === "network");
  return { exitCode, network: JSON.parse(await readFile(network.path, "utf8")) };
};

/**
 * @returns {Promise<{
 *   exitCode: number | null,
 *   network: { unanswered: ReadonlyArray<string>, refused: ReadonlyArray<string> },
 * }>} `network` is the attachment of the Scenario.
 */
export const runFailedScenario = async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "cogwork-failed-scenario-"));
  const abilityFolder = path.join(folder, "abilities");
  try {
    await mkdir(abilityFolder);
    await writeFile(path.join(folder, "playwright.config.mjs"), config);
    await writeFile(path.join(folder, "failed.scenario.mjs"), scenarioOf(abilityFolder));
    await writeFile(path.join(abilityFolder, "requests.mjs"), abilityFile);
    return await runPlaywright(folder);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
};
