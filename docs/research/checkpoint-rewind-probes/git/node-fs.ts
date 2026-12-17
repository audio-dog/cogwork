import { mkdirSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Writes many small files with different text. One synchronous loop is the fast way to make
 * 100,000 files; the cases of the Git module use the Effect `FileSystem` for all other work.
 */
export const writeManyFiles = (root: string, count: number, filesInFolder: number, tag = "") => {
  for (const index of Array.from({ length: count }, (_, position) => position)) {
    const folder = join(root, "bulk", String(Math.floor(index / filesInFolder)));
    if (index % filesInFolder === 0) mkdirSync(folder, { recursive: true });
    writeFileSync(
      join(folder, `file-${index}.txt`),
      `file ${index} ${tag}\n${`line of file ${index} with some text to read\n`.repeat(6)}`,
    );
  }
};

/** Changes the time of each file, so that the stat data in an index no longer matches. */
export const touchManyFiles = (root: string, count: number, filesInFolder: number, time: Date) => {
  for (const index of Array.from({ length: count }, (_, position) => position)) {
    const folder = join(root, "bulk", String(Math.floor(index / filesInFolder)));
    utimesSync(join(folder, `file-${index}.txt`), time, time);
  }
};
