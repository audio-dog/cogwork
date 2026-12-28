import { Effect, FileSystem } from "effect";

import { startFakeNetwork } from "./fake-network.mjs";

type Hosts = Parameters<typeof startFakeNetwork>[1];

const start = (folder: string, hosts: Hosts) => Effect.promise(() => startFakeNetwork(folder, hosts));

export const acquireFakeNetwork = Effect.fn("acquireFakeNetwork")(function* (hosts: Hosts) {
  const fs = yield* FileSystem.FileSystem;
  const folder = yield* fs.makeTempDirectoryScoped();
  return yield* Effect.acquireRelease(start(`${folder}/network`, hosts), ({ close }) =>
    Effect.promise(close),
  );
});
