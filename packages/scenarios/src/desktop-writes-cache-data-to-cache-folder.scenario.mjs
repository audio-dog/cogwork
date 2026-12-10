import { readdir } from "node:fs/promises";
import path from "node:path";

import { expect, test } from "./cogwork.mjs";

const cacheDataNames = ["GPUCache", "main.log", "telemetry.db"];

// Chromium makes and removes files during the walk, and `readdir` then fails. The poll reads again.
const cacheDataLocations = (dataFolder) =>
  readdir(dataFolder, { recursive: true }).then(
    (entries) => entries.filter((entry) => cacheDataNames.includes(path.basename(entry))).toSorted(),
    () => [],
  );

test("The desktop app writes its log, the telemetry store and the session data of Electron to the cache folder of the Data folder", async ({
  cogwork,
}) => {
  await expect
    .poll(() => cacheDataLocations(cogwork.dataFolder))
    .toEqual(["cache/desktop/GPUCache", "cache/logs/main.log", "cache/telemetry.db"]);
});
