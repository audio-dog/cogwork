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

const branchStarts = [" ", ":", "/", "'", '"'];

const wordEnds = ["", " *", ";*", "'*", '"*'];

const gitPushWord = (word: string) => wordEnds.map((end) => `*git push*${word}${end}`);

const pushToBranchRules = (branch: string) => [
  ...branchStarts.flatMap((start) => gitPushWord(`${start}${branch}`)),
  ...wordEnds.map((end) => `*gh api*/heads/${branch}${end}`),
];

const unleasedOrDeletingPushWords = [
  " --force",
  " -f",
  " -fu",
  " -uf",
  " --force-with-lease",
  " --delete",
  " -d",
  " --prune",
  " --mirror",
  " --all",
];

export const agentPushRules = (workspaceBaseBranch: string) => [
  ...unleasedOrDeletingPushWords.flatMap(gitPushWord),
  "*git push* +*",
  ...pushToBranchRules("main"),
  ...pushToBranchRules(workspaceBaseBranch),
];

export const stackedCommandRules = {
  allow: [],
  deny: [
    ...codingCommandRules.deny,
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
    "*gh api*createRef*",
    "*gh api*updateRef*",
    "*gh api*git/refs*force=true*",
    "*gh api*unstack*",
  ],
};
