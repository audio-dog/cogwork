import { readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";

import { ability } from "../ability.mjs";
import { replaceFile } from "../clock.mjs";
import { leaveOut } from "./programs.mjs";

/**
 * @typedef {object} GhLogin
 * @property {string} [host] `"github.com"` when absent.
 * @property {string} name
 * @property {string} token The fake GitHub accepts it when an account of `github.person` has it.
 * @property {boolean} [active] Tells if the login is the active one of its host. When no login of a host has `true`,
 *   the first one with no `active` is the active one. Two logins of one host with `true` are an error.
 * @property {boolean} [valid] `true` when absent. `gh auth status` reports a login with `false` as failed, and
 *   `gh auth token` still gives its token.
 * @property {string} [error] The reason that `gh auth status` gives for a login with `valid: false`. With none, it
 *   gives no reason.
 */

/**
 * A key that is absent keeps its value.
 *
 * @typedef {object} GhState
 * @property {string} [version] The version number, `"2.101.0"` at the start.
 * @property {ReadonlyArray<GhLogin>} [logins] All logins of `gh`, in the order in which it lists them. An empty list is
 *   a `gh` with no login. At the start it has one login of github.com: `github.login` with `github.token`.
 * @property {string | null} [output] The text that `gh auth status` prints in place of its answer, with and without
 *   `--json`, with the exit code 0. `null` gives the answer again.
 */

/**
 * The `PATH` of an instance has a program `gh` of the fixture, and not the `gh` of the machine. It answers only
 * `gh --version`, `gh auth status`, `gh auth status --json hosts` and `gh auth token`, in the form of gh 2.101.0, with
 * the flags `--hostname` and, for the token, `--user`. Each other command and flag, such as `--jq`, ends with the exit
 * code 1. It reads no variable with a token, and it sends no request. It works the same in a live run.
 *
 * `cogwork.program("gh", false)` takes the program out of the `PATH`, and the option `programs` does not.
 *
 * A login shell of macOS puts the folders of `/etc/paths` and `/etc/paths.d` before the `PATH` that it gets. So a command
 * in such a shell can find the `gh` of the machine.
 *
 * @typedef {object} GhOptions
 * @property {GhState} [gh] The state of `gh` before the first start of the app.
 */

/**
 * @typedef {object} GhVerbs
 * @property {(state: GhState) => Promise<void>} gh Changes the state of `gh`, and ends when the next start of the
 *   program reads it. When it rejects, the state stays as it was.
 */

const fakeGh = path.join(import.meta.dirname, "../fake-gh.mjs");

const stateFileOf = (instance) => path.join(instance.folder, "gh.json");

const completeLogin = ({ host = "github.com", valid = true, ...login }) => ({ ...login, host, valid });

const chooseActive = (loginsOfHost) => {
  const chosen = loginsOfHost.filter(({ active }) => active);
  if (chosen.length > 1)
    throw new Error(
      `The host ${chosen[0].host} has more than one active login: ${chosen.map(({ name }) => name).join(", ")}.`,
    );
  const activeLogin = chosen[0] ?? loginsOfHost.find(({ active }) => active === undefined);
  return loginsOfHost.map((login) => ({ ...login, active: login === activeLogin }));
};

const completeLogins = (logins) =>
  Object.values(Object.groupBy(logins.map(completeLogin), ({ host }) => host)).flatMap(chooseActive);

const writeState = (instance, current, given = {}) => {
  const { version = current.version, logins = current.logins, output = current.output } = given;
  replaceFile(stateFileOf(instance), JSON.stringify({ version, logins: completeLogins(logins), output }));
};

export default ability({
  prepare: async (instance, { gh }) => {
    leaveOut(instance, ["gh"]);
    const { login, token } = instance.github;
    writeState(instance, { version: "2.101.0", logins: [{ name: login, token }], output: null }, gh);
    const hostsFile = path.join(instance.home, ".config/gh/hosts.yml");
    await writeFile(
      path.join(instance.bin, "gh"),
      `#!/bin/sh\nexec '${process.execPath}' '${fakeGh}' '${stateFileOf(instance)}' '${hostsFile}' "$@"\n`,
      { flag: "wx", mode: 0o755 },
    );
  },
  verbs: ({ instance }) => ({
    gh: async (state) => writeState(instance, JSON.parse(readFileSync(stateFileOf(instance), "utf8")), state),
  }),
});
