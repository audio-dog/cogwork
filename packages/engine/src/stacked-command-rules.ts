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
  deny: [...codingCommandRules.deny, "*git push*"],
};
