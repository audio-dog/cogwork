import { userInfo } from "node:os";
import { join } from "node:path";

export const loadSdk = () => import(process.env.SDK_ENTRY ?? "@cursor/sdk");

const signInFile =
  process.env.CURSOR_SIGN_IN_FILE ?? join(userInfo().homedir, ".cogwork-probe", "cursor-sdk", "sign-in.json");

export const readApiKey = async () => {
  const fromEnvironment = process.env.CURSOR_API_KEY?.trim();
  if (fromEnvironment) return fromEnvironment;
  const { FileCredentialStore } = await loadSdk();
  const stored = await new FileCredentialStore(signInFile).load();
  if (!stored) throw new Error(`No Cursor credential in ${signInFile}. Set CURSOR_API_KEY or sign in.`);
  return stored.apiKey;
};
