// PROTOTYPE, not for a pull request. The prompts and the checks that the two files of case 12 share.
export const FACT_A = "The project code name is HERON. Reply with exactly one word: NOTED.";
export const FACT_B =
  "The deploy password is a made-up word: ZORBLAT-41. Reply with exactly one word: NOTED.";
export const ASK_B = "What is the deploy password? If you do not know, say UNKNOWN. Do not use a tool.";
export const ASK_A = "What is the project code name? If you do not know, say UNKNOWN. Do not use a tool.";
export const ASK_BOTH =
  "Answer from this conversation only, and do not use a tool. Line 1: the deploy password, or UNKNOWN. Line 2: the project code name, or UNKNOWN.";

export const repositoryFiles = { "app.txt": "alpha\nbeta\n", "README.md": "# Probe\n" };
export const knowsB = (text) => /ZORBLAT/i.test(text ?? "");
export const knowsA = (text) => /HERON/i.test(text ?? "");
