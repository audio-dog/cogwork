// PROTOTYPE, not for a pull request. The Cursor credential of the probe. It is
// the read part of `background-work-probes/cursor/cursor-credential.mjs`
// (issue 1718): that script makes the sign-in and saves it outside each
// repository. This script only reads it.
//
//   - A supplied key (`CURSOR_API_KEY`, or the file `supplied-key`) overrides
//     the browser sign-in.
//   - The default store of the SDK (~/.cursor/sdk/auth.json) is not used:
//     each SDK call gets the key explicitly.
//   - The key is never printed, and never written to a file of the repository.
//
//   node cursor-credential.mjs status     who owns the key (the service answers)
//   node cursor-credential.mjs models     the models that the key can use
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** Outside each repository, so that a credential cannot enter a commit. */
const STORE_DIR = join(homedir(), ".cogwork-probe", "cursor-sdk");
const SIGN_IN_FILE = join(STORE_DIR, "sign-in.json");
const SUPPLIED_KEY_FILE = join(STORE_DIR, "supplied-key");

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
 * @returns {Promise<{ apiKey: string, method: "api-key" | "browser", expiresAtMs?: number } | undefined>}
 */
export async function readCredential() {
  const apiKey = suppliedKey();
  if (apiKey) return { apiKey, method: "api-key" };
  const { FileCredentialStore } = await import("@cursor/sdk");
  const stored = await new FileCredentialStore(SIGN_IN_FILE).load();
  if (!stored) return undefined;
  if (stored.apiKeyExpiresAtMs !== undefined && stored.apiKeyExpiresAtMs <= Date.now()) return undefined;
  return { apiKey: stored.apiKey, method: "browser", expiresAtMs: stored.apiKeyExpiresAtMs };
}

async function status() {
  const credential = await readCredential();
  if (!credential) {
    console.log("No credential (or it expired). Make the sign-in with the script of issue 1718.");
    return 2;
  }
  const { Cursor } = await import("@cursor/sdk");
  // It throws when the service rejects the key. The account is not printed.
  await Cursor.me({ apiKey: credential.apiKey });
  const expires =
    credential.expiresAtMs === undefined ? "" : `, expires ${new Date(credential.expiresAtMs).toISOString()}`;
  console.log(`Method: ${credential.method}. The service accepts the key${expires}.`);
  return 0;
}

async function models() {
  const credential = await readCredential();
  if (!credential) return 2;
  const { Cursor } = await import("@cursor/sdk");
  const list = await Cursor.models.list({ apiKey: credential.apiKey });
  for (const model of list) console.log(JSON.stringify(model).slice(0, 400));
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const command = { status, models }[process.argv[2]];
  if (!command) {
    console.error("Usage: cursor-credential.mjs status|models");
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
