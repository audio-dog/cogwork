import { Effect, FileSystem } from "effect";

import { startFakeNetwork } from "./fake-network.mjs";

type Hosts = Parameters<typeof startFakeNetwork>[1];
type RealHosts = Parameters<typeof startFakeNetwork>[2];

const start = (folder: string, hosts: Hosts, realHosts: RealHosts) =>
  Effect.promise(() => startFakeNetwork(folder, hosts, realHosts));

export const acquireFakeNetwork = Effect.fn("acquireFakeNetwork")(function* (
  hosts: Hosts,
  realHosts?: RealHosts,
) {
  const fs = yield* FileSystem.FileSystem;
  const folder = yield* fs.makeTempDirectoryScoped();
  return yield* Effect.acquireRelease(start(`${folder}/network`, hosts, realHosts), ({ close }) =>
    Effect.promise(close),
  );
});
