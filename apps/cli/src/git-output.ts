import type { Git } from "@cogwork/engine";

const parseWorktreeBlock = (block: string) => {
  const fields = block.split("\0");
  const field = (prefix: string) =>
    fields.find((value) => value.startsWith(prefix))?.slice(prefix.length) ?? null;
  const path = field("worktree ");
  const branchRef = field("branch ");
  return {
    entry: path ? { path, branch: branchRef ? branchRef.replace("refs/heads/", "") : null } : null,
    prunable: fields.some((value) => value === "prunable" || value.startsWith("prunable ")),
  };
};

export const parseWorktrees = (stdout: string) => {
  const parsed = stdout.split("\0\0").filter(Boolean).map(parseWorktreeBlock);
  return {
    entries: parsed.flatMap(({ entry, prunable }) => {
      if (!entry || prunable) return [];
      return [entry];
    }),
    hasPrunable: parsed.some(({ prunable }) => prunable),
  };
};

const countAt = (parts: ReadonlyArray<string>, index: number) => {
  const value = Number(parts[index]);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
};

export const parseDivergence = (stdout: string) => {
  const parts = stdout.trim().split(/\s+/);
  const behind = countAt(parts, 0);
  const ahead = countAt(parts, 1);
  if (behind === null || ahead === null) return null;
  return { ahead, behind } satisfies Git.BranchDivergence;
};

export const parseRefObjects = (output: string) =>
  new Map(
    output.split("\n").flatMap((line) => {
      const [objectId, ref] = line.split("\t");
      const missingRefPart = !objectId || !ref;
      if (missingRefPart) return [];
      return [[ref, objectId] as const];
    }),
  );
