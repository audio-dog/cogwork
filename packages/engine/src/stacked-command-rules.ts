export const codingCommandRules = {
  allow: [],
  deny: [
    "*gh pr merge*",
    "*gh pr review*--approve*",
    "*gh pr review* -a*",
    "*gh pr close*",
    "*gh issue close*",
    "*gh repo*",
    "*gh secret*",
    "*gh auth*",
  ],
};

const wordEnds = ["", " *", ";*"];

const gitPushWord = (word: string) => wordEnds.map((end) => `*git push*${word}${end}`);

export const pushToBranchRules = (branch: string) => [
  ...[" ", ":", "/"].flatMap((before) => gitPushWord(`${before}${branch}`)),
  ...wordEnds.map((end) => `*gh api*/heads/${branch}${end}`),
];

const unleasedOrDeletingPushRules = [
  ...[" --force", " -f", " --delete", " -d", " --prune", " --mirror", " --all"].flatMap(gitPushWord),
  "*git push* +*",
  "*git push* :*",
];

export const stackedCommandRules = {
  allow: [],
  deny: [
    ...codingCommandRules.deny,
    ...unleasedOrDeletingPushRules,
    ...pushToBranchRules("main"),
    "*gh stack*",
    "*gh api*/merge*",
    "*gh api*mergePullRequest*",
    "*gh api*AutoMerge*",
    "*gh api*enqueuePullRequest*",
    "*gh api*APPROVE*",
    "*gh api*state=closed*",
    "*gh api*closePullRequest*",
    "*gh api*CLOSED*",
    "*gh api*DELETE*",
    "*gh api*deleteRef*",
    "*gh api*unstack*",
  ],
};
