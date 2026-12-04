import type { ControlStore, DaemonLimitUpdate } from "@cogwork/contracts";
import { useAtom } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import { useId } from "react";

import { setDaemonLimitAtom } from "../daemon/atoms";
import { currentControlStore } from "./daemon-limit-state";

const submittedRevisionAtom = Atom.family((_instance: string) => Atom.make<number | null>(null));

export function useDaemonLimit(board: ControlStore | null) {
  const [result, run] = useAtom(setDaemonLimitAtom);
  const [submittedRevision, setSubmittedRevision] = useAtom(submittedRevisionAtom(useId()));
  const written = AsyncResult.isSuccess(result) ? result.value : null;
  const controlStore = currentControlStore(board, written, submittedRevision);
  const setLimit = (update: DaemonLimitUpdate) => {
    setSubmittedRevision(update.expectedRevision);
    run({ payload: { update } });
  };
  return { controlStore, result, setLimit };
}
