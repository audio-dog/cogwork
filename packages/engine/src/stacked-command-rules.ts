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

export const stackedCommandRules = {
  allow: [],
  deny: [
    ...codingCommandRules.deny,
    "*git push*",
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
