import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const daemonHome = process.env.COGWORK_HOME || join(homedir(), ".cogwork");
export const desktopDirectory = join(daemonHome, "desktop");
export const cacheDirectory = join(daemonHome, "cache");
export const campaignDirectory = join(homedir(), "campaign");
export const manifestPath = join(campaignDirectory, "manifest.json");

export const describe = (error) => (error instanceof Error ? error.message : String(error));
export const say = (message) => console.log(`perf-campaign: ${message}`);
export const stamp = () => new Date().toISOString();

export const readManifest = () => {
  try {
    return JSON.parse(readFileSync(manifestPath, "utf8"));
  } catch {
    return null;
  }
};
