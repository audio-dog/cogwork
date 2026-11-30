import type { Git } from "@cogwork/engine";
import * as Record from "effect/Record";

interface GitOperationState {
  readonly marker: string;
  readonly identityPaths: readonly [string, ...ReadonlyArray<string>];
}

const gitOperationStates = {
  merge: [{ marker: "MERGE_HEAD", identityPaths: ["MERGE_HEAD"] }],
  rebase: [
    { marker: "rebase-merge", identityPaths: ["rebase-merge/onto", "rebase-merge/orig-head"] },
    { marker: "rebase-apply/rebasing", identityPaths: ["rebase-apply/onto", "rebase-apply/orig-head"] },
  ],
  "cherry-pick": [{ marker: "CHERRY_PICK_HEAD", identityPaths: ["CHERRY_PICK_HEAD"] }],
} satisfies { readonly [Operation in Git.GitOperation]: ReadonlyArray<GitOperationState> };

export const gitOperationMarkers = Record.toEntries(gitOperationStates).flatMap(([operation, states]) =>
  states.map((state) => ({ operation, ...state })),
);

export const operationRecordKey = "cogwork.operation";

export const encodeOperationRecord = ({ operation, identity, head }: Git.GitOperationRecord) =>
  `${operation} ${identity} ${head}`;

export const decodeOperationRecord = (value: string) => {
  const [recordedOperation, identity, head, ...rest] = value.trim().split(" ");
  const operation = Record.keys(gitOperationStates).find((candidate) => candidate === recordedOperation);
  const complete = operation && identity && head && rest.length === 0;
  return complete ? ({ operation, identity, head } satisfies Git.GitOperationRecord) : null;
};
