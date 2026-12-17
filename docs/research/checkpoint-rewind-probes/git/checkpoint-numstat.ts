export interface TurnDiffFile {
  readonly path: string;
  readonly previousPath?: string;
  readonly additions: number;
  readonly deletions: number;
}

const countsPattern = /^(\d+|-)\t(\d+|-)\t/;
const lineCount = (count: string | undefined) => (count === undefined || count === "-" ? 0 : Number(count));

interface Fold {
  readonly files: ReadonlyArray<TurnDiffFile>;
  readonly skip: number;
}

// `git diff --numstat -z` writes "<added>\t<deleted>\t<path>\0". For a rename the path is empty,
// and the two records that follow are the old path and the new path.
const step =
  (records: ReadonlyArray<string>) =>
  (fold: Fold, record: string, index: number): Fold => {
    if (fold.skip > 0) return { files: fold.files, skip: fold.skip - 1 };
    const counts = countsPattern.exec(record);
    if (counts === null) return fold;
    const size = { additions: lineCount(counts[1]), deletions: lineCount(counts[2]) };
    const path = record.slice(counts[0].length);
    if (path !== "") return { files: [...fold.files, { path, ...size }], skip: 0 };
    const previousPath = records[index + 1] ?? "";
    const renamedPath = records[index + 2] ?? "";
    if (renamedPath === "") return { files: fold.files, skip: 2 };
    return { files: [...fold.files, { path: renamedPath, previousPath, ...size }], skip: 2 };
  };

export const parseNumstat = (numstat: string) => {
  const records = numstat.split("\0");
  const initial: Fold = { files: [], skip: 0 };
  return records
    .reduce(step(records), initial)
    .files.toSorted((left, right) => left.path.localeCompare(right.path));
};
