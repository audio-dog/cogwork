import type { ControlStore, DaemonLimitUpdate } from "@cogwork/contracts";
import { useAtom } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";

import { setDaemonLimitAtom } from "../daemon/atoms";
import { currentControlStore } from "./daemon-limit-state";

export function useDaemonLimit(board: ControlStore | null) {
  const [result, run] = useAtom(setDaemonLimitAtom);
  const [submittedRevision, setSubmittedRevision] = useState<number | null>(null);
  const written = AsyncResult.isSuccess(result) ? result.value : null;
  const controlStore = currentControlStore(board, written, submittedRevision);
  const setLimit = (update: DaemonLimitUpdate) => {
    setSubmittedRevision(update.expectedRevision);
    run({ payload: { update } });
  };
  return { controlStore, result, setLimit };
}
