import * as Arr from "effect/Array";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import type { CheckpointRef } from "./checkpoint-capture";
import { capture, checkpointFixture, checkpointLayer, first, second } from "./checkpoint-fixtures";
import { executeFixtureCommand } from "./platform-fixtures";
import * as TurnDiff from "./turn-diff";

export const turnDiffLayer = TurnDiff.layer.pipe(Layer.provideMerge(checkpointLayer));

export const commitAll = (message: string) => `git add -A && git commit -qm ${message}`;
export const oldCommit = (message: string) =>
  `git add -A && GIT_COMMITTER_DATE='@1500000000 +0000' git commit -qm ${message}`;
export const upstreamCommit = (script: string) => `(cd ../upstream && ${script} && ${commitAll("upstream")})`;

export const fixtureWithUpstream = Effect.fn("test.fixtureWithUpstream")(function* (before = "true") {
  const fixture = yield* checkpointFixture();
  yield* fixture.run(`seq 20 > long.txt && ${commitAll("long")}`);
  yield* executeFixtureCommand(fixture.root, "git clone -q repository upstream");
  yield* fixture.run(`git remote add origin ../upstream && git fetch -q origin && ${before}`);
  return fixture;
});

export const captureTurn = Effect.fn("test.captureTurn")(function* (
  { repository, run }: Effect.Success<ReturnType<typeof checkpointFixture>>,
  script: string,
) {
  yield* capture(repository, first);
  yield* run(script);
  yield* capture(repository, second, first);
});

export const readTurn = Effect.fn("test.readTurn")(function* (
  repository: string,
  options: Pick<TurnDiff.TurnDiffInput, "ignoreWhitespace"> & { readonly to?: CheckpointRef } = {},
) {
  const turnDiff = yield* TurnDiff.TurnDiff;
  const input = { repository, from: first, to: second, ...options } as const;
  return {
    files: yield* turnDiff.turnDiffFiles(input),
    patch: yield* turnDiff.turnDiffText(input),
  };
});

const fileOf = (section: string) => section.split("\n", 1)[0] ?? "";

const changedLines = (section: string) =>
  section
    .split(/^(?=@@ )/m)
    .slice(1)
    .join("")
    .split("\n");

const countsOf = (lines: ReadonlyArray<string>) => ({
  additions: lines.filter((line) => line.startsWith("+")).length,
  deletions: lines.filter((line) => line.startsWith("-")).length,
});

export const countsOfPatch = (text: string) => {
  const sections = text.split(/^(?=diff --git )/m).filter(Boolean);
  return Object.values(Arr.groupBy(sections, fileOf)).map((ofOneFile) =>
    countsOf(ofOneFile.flatMap(changedLines)),
  );
};
