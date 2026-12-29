const defaultTokens = 16_000;
const minimumTokens = 1_024;
const maximumTokens = 64_000;
const bytesForEachToken = 4;

export const handoffBudgetBytes = (settingTokens = defaultTokens) =>
  Math.min(maximumTokens, Math.max(minimumTokens, settingTokens)) * bytesForEachToken;
