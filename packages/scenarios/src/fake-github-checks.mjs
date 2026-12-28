import { GitHubRefusal, onRepository } from "./fake-github-repository.mjs";
import { plainText } from "./fake-http.mjs";

const checkRunJson = (check) => ({
  id: check.id,
  name: check.name,
  status: "completed",
  conclusion: check.conclusion,
  started_at: check.completedAt,
  completed_at: check.completedAt,
  details_url: null,
  output: { title: check.name, summary: check.summary },
  app: check.log === undefined ? undefined : { slug: "github-actions" },
});

export const makeChecks = ({ pullOf, isoNow, nextId }) => {
  const checks = new Map();
  const checksOf = (sha) => checks.get(sha) ?? [];

  const logOf = (jobId) => {
    const check = [...checks.values()].flat().find(({ id }) => id === Number(jobId));
    if (check?.log !== undefined) return check.log;
    throw new GitHubRefusal(`The fake GitHub has no check ${jobId} with a log`, {
      status: 404,
      answer: { message: "Not Found" },
    });
  };

  const failCheck = (number, { name, summary = null, log }) => {
    const { headSha } = pullOf(number);
    checks.set(headSha, [
      ...checksOf(headSha).filter((check) => check.name !== name),
      { id: nextId(), name, conclusion: "failure", summary, log, completedAt: isoNow() },
    ]);
  };

  const routes = [
    {
      method: "GET",
      pattern: onRepository(/\/commits\/([^/]+)\/check-runs/),
      answer: (_url, _body, sha) => ({ check_runs: checksOf(sha).map(checkRunJson) }),
    },
    {
      method: "GET",
      pattern: onRepository(/\/actions\/jobs\/(\d+)\/logs/),
      send: plainText,
      answer: (_url, _body, jobId) => logOf(jobId),
    },
  ];

  return { directVerbs: { failCheck }, routes };
};
