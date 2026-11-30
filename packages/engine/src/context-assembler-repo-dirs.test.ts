import { assert, describe, it } from "@effect/vitest";

import { repoDirsFrom } from "./context-assembler";

describe("repoDirsFrom", () => {
  it("walks project-root-first down to the worktree cwd", () => {
    assert.deepStrictEqual(
      [...repoDirsFrom("/repos/app/packages/web", "/repos/app")],
      ["/repos/app", "/repos/app/packages", "/repos/app/packages/web"],
    );
  });

  it("returns a single directory when cwd is the project root", () => {
    assert.deepStrictEqual([...repoDirsFrom("/repos/app", "/repos/app")], ["/repos/app"]);
  });

  it("ignores trailing slashes on both ends", () => {
    assert.deepStrictEqual(
      [...repoDirsFrom("/repos/app/packages/", "/repos/app/")],
      ["/repos/app", "/repos/app/packages"],
    );
  });

  it("falls back to the cwd alone when it sits outside the project root", () => {
    assert.deepStrictEqual([...repoDirsFrom("/somewhere/else", "/repos/app")], ["/somewhere/else"]);
  });
});
