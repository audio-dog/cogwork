// The program `gh` that `abilities/gh.mjs` writes starts this file.
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

const [stateFile, hostsFile, ...args] = process.argv.slice(2);

const hostname = { type: "string", short: "h" };

const noLogin = "You are not logged into any GitHub hosts. To log in, run: gh auth login\n";

const versionAnswer = ({ version }) => ({
  output: `gh version ${version} (2026-09-15)\nhttps://github.com/cli/cli/releases/tag/v${version}\n`,
});

const jsonOf = ({ host, name, active, valid, error }) => ({
  state: valid ? "success" : "error",
  error: valid ? undefined : error,
  active,
  host,
  login: name,
  tokenSource: hostsFile,
  scopes: valid ? "repo, read:org, workflow" : undefined,
  gitProtocol: "https",
});

const linesOf = ({ host, name, active, valid, error }) => {
  const account = `${host} account ${name} (${hostsFile})`;
  const activeLine = `  - Active account: ${active}`;
  if (valid)
    return [
      `  ✓ Logged in to ${account}`,
      activeLine,
      "  - Git operations protocol: https",
      "  - Token: ********",
    ];
  const errorLines = error === undefined ? [] : [`  - ${error}`];
  return [`  X Failed to log in to ${account}`, activeLine, ...errorLines];
};

const statusAnswer = ({ logins, output }, { hostname: host, json }) => {
  if (output !== null) return { output };
  const listed = host === undefined ? logins : logins.filter((login) => login.host === host);
  const errors = listed.length === 0 ? noLogin : "";
  if (json !== undefined) {
    const hosts = Object.groupBy(listed.map(jsonOf), (login) => login.host);
    return { output: `${JSON.stringify({ hosts })}\n`, errors };
  }
  if (listed.length === 0) return { errors, exitCode: 1 };
  const text = Object.entries(Object.groupBy(listed, (login) => login.host))
    .flatMap(([name, ofHost]) => [name, ...ofHost.flatMap(linesOf)])
    .map((line) => `${line}\n`)
    .join("");
  return listed.every(({ valid }) => valid) ? { output: text } : { errors: text, exitCode: 1 };
};

const tokenAnswer = ({ logins }, { hostname: host = "github.com", user }) => {
  const isSelected = ({ name, active }) => (user === undefined ? active : name === user);
  const login = logins.find((each) => each.host === host && isSelected(each));
  if (login !== undefined) return { output: `${login.token}\n` };
  const account = user === undefined ? "" : ` account ${user}`;
  return { errors: `no oauth token found for ${host}${account}\n`, exitCode: 1 };
};

const commands = [
  { words: ["--version"], options: {}, answer: versionAnswer },
  { words: ["auth", "status"], options: { hostname, json: { type: "string" } }, answer: statusAnswer },
  {
    words: ["auth", "token"],
    options: { hostname, user: { type: "string", short: "u" } },
    answer: tokenAnswer,
  },
];

const readCommand = () => {
  const command = commands.find(({ words }) => words.every((word, index) => args[index] === word));
  if (command === undefined) return undefined;
  const { words, options, answer } = command;
  try {
    const { values } = parseArgs({ args: args.slice(words.length), options });
    const { json = "hosts" } = values;
    return json === "hosts" ? { answer, values } : undefined;
  } catch {
    return undefined;
  }
};

const refusal = {
  errors: `The \`gh\` of the fixture does not answer the command \`gh ${args.join(" ")}\`.\n`,
  exitCode: 1,
};

const answerCommand = () => {
  const command = readCommand();
  if (command === undefined) return refusal;
  return command.answer(JSON.parse(readFileSync(stateFile, "utf8")), command.values);
};

const { output = "", errors = "", exitCode = 0 } = answerCommand();
process.stdout.write(output);
process.stderr.write(errors);
process.exitCode = exitCode;
