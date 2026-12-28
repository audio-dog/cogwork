import { onRepository } from "./fake-github-repository.mjs";

const checkRunJson = (check) => ({
  id: check.id,
  name: check.name,
  status: "completed",
  conclusion: check.conclusion,
  started_at: check.completedAt,
  completed_at: check.completedAt,
  details_url: null,
  output: { title: check.name, summary: check.summary },
});

export const makeChecks = ({ pullOf, isoNow, nextId }) => {
  const checks = new Map();
  const checksOf = (sha) => checks.get(sha) ?? [];

  const failCheck = (number, { name, summary = null }) => {
    const { headSha } = pullOf(number);
    checks.set(headSha, [
      ...checksOf(headSha).filter((check) => check.name !== name),
      { id: nextId(), name, conclusion: "failure", summary, completedAt: isoNow() },
    ]);
  };

  const routes = [
    {
      method: "GET",
      pattern: onRepository(/\/commits\/([^/]+)\/check-runs/),
      answer: (_url, _body, sha) => ({ check_runs: checksOf(sha).map(checkRunJson) }),
    },
  ];

  return { directVerbs: { failCheck }, routes };
};
