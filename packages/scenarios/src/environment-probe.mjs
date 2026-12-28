import { readdir } from "node:fs/promises";

export const readInstanceFolders = async () =>
  (await readdir("/tmp")).filter((name) => name.startsWith("cogwork-scenario-"));
