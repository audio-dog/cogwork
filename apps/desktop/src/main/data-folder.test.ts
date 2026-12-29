import { assert, it, vi } from "@effect/vitest";

import { adoptDataFolder, type DataFolderApp } from "./data-folder";

it("[DF-06] keeps the session data and the crash dumps in the cache folder and limits the HTTP cache to 128 MiB", () => {
  const setPath = vi.fn<DataFolderApp["setPath"]>();
  const appendSwitch = vi.fn<DataFolderApp["commandLine"]["appendSwitch"]>();

  const { root } = adoptDataFolder({
    commandLine: { appendSwitch },
    getPath: () => "/home/person",
    requestSingleInstanceLock: () => true,
    setPath,
  });

  assert.deepStrictEqual(Object.fromEntries(setPath.mock.calls), {
    userData: `${root}/desktop`,
    sessionData: `${root}/cache/desktop`,
    crashDumps: `${root}/cache/crash-dumps`,
  });
  assert.deepStrictEqual(appendSwitch.mock.calls, [["disk-cache-size", "134217728"]]);
});
