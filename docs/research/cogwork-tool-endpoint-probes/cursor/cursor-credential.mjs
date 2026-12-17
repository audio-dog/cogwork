// PROTOTYPE, not for a pull request. The Cursor credential of the probe,
// handled as t3code handles it (packages/provider-cursor/src/server/auth.ts,
// credentialStore.ts, driver.ts, client.ts in t3code):
//
//   - Two methods: a browser sign-in, or an API key that the person supplies.
//   - A supplied key overrides the sign-in. While one is set, the browser
//     sign-in is refused.
//   - The host owns the store. The default store of the SDK
//     (~/.cursor/sdk/auth.json) and the ambient lookup of the SDK are not
//     used: each SDK call gets the key explicitly.
//   - A sign-in goes to memory first and is saved only when it completes.
//     A saved sign-in that the service rejects is cleared.
//   - Sign-out deletes the local credential only. The key stays valid until
//     it expires, unless the person deletes it on the Cursor dashboard.
//
// The key is never printed.
//
//   node cursor-credential.mjs status
//   node cursor-credential.mjs sign-in [--open]   browser sign-in
//   node cursor-credential.mjs paste              supply an API key (hidden input)
//   pbpaste | node cursor-credential.mjs paste    supply an API key from the clipboard
//   node cursor-credential.mjs sign-out           delete the stored sign-in
//   node cursor-credential.mjs forget-key         delete the supplied key
import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** Outside each repository, so that a credential cannot enter a commit. */
const STORE_DIR = join(homedir(), ".cogwork-probe", "cursor-sdk");
const SIGN_IN_FILE = join(STORE_DIR, "sign-in.json");
const SUPPLIED_KEY_FILE = join(STORE_DIR, "supplied-key");
/** The same limit as `AUTH_TIMEOUT_MS` in t3code. */
const SIGN_IN_TIMEOUT_MS = 300_000;
const API_KEY_NAME = "Cogwork - live-turn probe";

/** The key that the person supplied: the environment first, then the stored one. */
function suppliedKey() {
  const fromEnvironment = process.env.CURSOR_API_KEY?.trim();
  if (fromEnvironment) return fromEnvironment;
  try {
    return readFileSync(SUPPLIED_KEY_FILE, "utf8").trim() || undefined;
  } catch (error) {
    if (error?.code === "ENOENT") return undefined;
    throw error;
  }
}

/**
 * The credential for an SDK call, or `undefined` when there is none.
 * @returns {Promise<{ apiKey: string, method: "api-key" | "browser", email?: string, expiresAtMs?: number } | undefined>}
 */
export async function readCredential() {
  const apiKey = suppliedKey();
  if (apiKey) return { apiKey, method: "api-key" };
  const { FileCredentialStore } = await import("@cursor/sdk");
  const stored = await new FileCredentialStore(SIGN_IN_FILE).load();
  if (!stored) return undefined;
  if (stored.apiKeyExpiresAtMs !== undefined && stored.apiKeyExpiresAtMs <= Date.now()) {
    return undefined;
  }
  return {
    apiKey: stored.apiKey,
    method: "browser",
    email: stored.email,
    expiresAtMs: stored.apiKeyExpiresAtMs,
  };
}

/** Ask the service who owns the key. It throws when the service rejects the key. */
async function verify(apiKey) {
  const { Cursor } = await import("@cursor/sdk");
  return Cursor.me({ apiKey });
}

const describeUser = (user) =>
  `key "${user.apiKeyName}"${user.userEmail ? `, account ${user.userEmail}` : ""}`;

async function status() {
  const credential = await readCredential();
  if (!credential) {
    console.log("No credential. Run `sign-in` or `paste`.");
    return 2;
  }
  const user = await verify(credential.apiKey);
  const expires =
    credential.expiresAtMs === undefined ? "" : `, expires ${new Date(credential.expiresAtMs).toISOString()}`;
  console.log(`Method: ${credential.method}. The service accepts the ${describeUser(user)}${expires}.`);
  return 0;
}

async function signIn(openBrowser) {
  if (suppliedKey()) {
    console.error(
      "A supplied API key is set. Remove it (unset CURSOR_API_KEY, or run `forget-key`) before the browser sign-in.",
    );
    return 1;
  }
  const { Cursor, FileCredentialStore, InMemoryCredentialStore } = await import("@cursor/sdk");
  // The SDK writes to memory first: a sign-in that stops must not leave a credential.
  const pending = new InMemoryCredentialStore();
  await Cursor.auth.login({
    openBrowser,
    store: pending,
    signal: AbortSignal.timeout(SIGN_IN_TIMEOUT_MS),
    apiKeyName: API_KEY_NAME,
    onLoginUrl: (url) => {
      console.log(`Open this page and complete the sign-in. It expires in 5 minutes.\n  ${url}`);
    },
  });
  const credentials = await pending.load();
  if (!credentials) throw new Error("The Cursor sign-in returned no credential.");
  const store = new FileCredentialStore(SIGN_IN_FILE);
  await store.save(credentials);
  try {
    const user = await verify(credentials.apiKey);
    console.log(`Signed in. The service accepts the ${describeUser(user)}.`);
  } catch (error) {
    await store.clear();
    throw error;
  }
  return 0;
}

/** Read one line. On a terminal, the characters are not shown. */
async function readSecret() {
  const { stdin } = process;
  if (!stdin.isTTY) {
    let text = "";
    for await (const chunk of stdin) text += chunk;
    return text.trim();
  }
  process.stdout.write("Paste the Cursor API key, then press Enter (the key is not shown): ");
  stdin.setRawMode(true);
  stdin.setEncoding("utf8");
  let text = "";
  try {
    for await (const chunk of stdin) {
      for (const character of chunk) {
        if (character === "\u0003") throw new Error("Stopped.");
        if (character === "\r" || character === "\n") return text.trim();
        if (character === "\u007f") text = text.slice(0, -1);
        else text += character;
      }
    }
    return text.trim();
  } finally {
    stdin.setRawMode(false);
    stdin.pause();
    process.stdout.write("\n");
  }
}

async function paste() {
  const apiKey = await readSecret();
  if (!apiKey) {
    console.error("No key was given.");
    return 1;
  }
  // Save only a key that the service accepts.
  const user = await verify(apiKey);
  mkdirSync(STORE_DIR, { recursive: true, mode: 0o700 });
  writeFileSync(SUPPLIED_KEY_FILE, `${apiKey}\n`, { mode: 0o600 });
  chmodSync(SUPPLIED_KEY_FILE, 0o600);
  console.log(`Saved. The service accepts the ${describeUser(user)}. This key overrides a browser sign-in.`);
  return 0;
}

async function signOut() {
  const { FileCredentialStore } = await import("@cursor/sdk");
  await new FileCredentialStore(SIGN_IN_FILE).clear();
  console.log(
    "The stored sign-in is deleted. Its key stays valid until it expires: delete it on the API keys page of the Cursor dashboard to revoke it now.",
  );
  return 0;
}

function forgetKey() {
  rmSync(SUPPLIED_KEY_FILE, { force: true });
  console.log("The supplied key is deleted from this machine.");
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const commands = {
    status,
    "sign-in": () => signIn(process.argv.includes("--open")),
    paste,
    "sign-out": signOut,
    "forget-key": forgetKey,
  };
  const command = commands[process.argv[2]];
  if (!command) {
    console.error("Usage: cursor-credential.mjs status|sign-in [--open]|paste|sign-out|forget-key");
    process.exit(1);
  }
  try {
    // The SDK can keep handles open.
    process.exit(await command());
  } catch (error) {
    console.error(`FAILED: ${error?.name}: ${error?.message}`);
    process.exit(1);
  }
}
