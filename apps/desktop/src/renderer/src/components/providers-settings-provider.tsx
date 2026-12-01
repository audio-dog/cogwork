import type { HarnessName } from "@cogwork/contracts";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import * as Exit from "effect/Exit";
import type * as AsyncResult from "effect/reactivity/AsyncResult";
import { createContext, type ReactNode, use, useState } from "react";

import {
  checkHarnessesAtom,
  harnessCatalogsAtom,
  harnessReadinessAtom,
  setHarnessEnabledAtom,
} from "../daemon/atoms";
import { BoardResult, useBoard } from "../features/activity-session";
import { daemonFailureMessage } from "../features/daemon-failure";
import { relativeTime } from "../features/format";
import {
  applyHarnessEnablement,
  type HarnessEnablementOverlay,
  type HarnessItem,
  harnessEnablementView,
  harnessItems,
} from "../features/harnesses-view";

interface ProvidersValue {
  readonly state: {
    readonly providers: readonly HarnessItem[];
    readonly selected: HarnessItem | undefined;
    readonly checkedAtMillis: number | null;
    readonly load: "loading" | "ready" | "failed";
    readonly mutationFailure: ProviderMutationFailure | null;
  };
  readonly actions: {
    readonly select: (harness: HarnessName) => void;
    readonly check: () => void;
    readonly setEnabled: (harness: HarnessName, enabled: boolean) => void;
  };
  readonly meta: { readonly checking: boolean; readonly changing: boolean };
}

const ProvidersContext = createContext<ProvidersValue | null>(null);

interface HarnessCheckSubmission {
  readonly baselineCheckedAtMillis: number | null;
  readonly previousResult: AsyncResult.AsyncResult<unknown, unknown>;
}

interface ProviderMutationSubmission {
  readonly kind: "check" | "enablement";
  readonly failureTitle: string;
  readonly previousResult: AsyncResult.AsyncResult<unknown, unknown>;
}

interface ProviderMutationFailure {
  readonly title: string;
  readonly message: string;
}

export const useProviders = () => {
  const value = use(ProvidersContext);
  if (!value) throw new Error("Provider readers must render inside <Providers>");
  return value;
};

const providerLoadRules = [
  { when: (loaded: boolean, _failed: boolean) => loaded, value: "ready" },
  { when: (_loaded: boolean, failed: boolean) => failed, value: "failed" },
] as const;

const loadState = (loaded: boolean, failed: boolean): ProvidersValue["state"]["load"] =>
  providerLoadRules.find(({ when }) => when(loaded, failed))?.value ?? "loading";

export const checkLabel = (checking: boolean, checkedAtMillis: number | null, now: number) => {
  if (checking) return "Checking…";
  if (checkedAtMillis) return `Checked ${relativeTime(checkedAtMillis, now)}`;
  return "Check again";
};

export const harnessCheckState = (
  checkedAtMillis: number | null,
  result: AsyncResult.AsyncResult<unknown, unknown>,
  submission: HarnessCheckSubmission | null,
) => {
  const published = submission !== null && checkedAtMillis !== submission.baselineCheckedAtMillis;
  const requestFailed =
    submission !== null && result !== submission.previousResult && result._tag === "Failure";
  const settled = published || requestFailed;
  const checking = submission === null ? result.waiting : !settled;
  return { checking, settled };
};

export const providerMutationFailure = (
  result: AsyncResult.AsyncResult<unknown, unknown>,
  submission: ProviderMutationSubmission | null,
): ProviderMutationFailure | null => {
  const hasNoNewFailure =
    submission === null || result === submission.previousResult || result._tag !== "Failure";
  if (hasNoNewFailure) return null;
  return { title: submission.failureTitle, message: daemonFailureMessage(result.cause) };
};

export function Providers({ children }: { readonly children: ReactNode }) {
  const boardResult = useBoard();
  const catalogResult = useAtomValue(harnessCatalogsAtom);
  const readinessResult = useAtomValue(harnessReadinessAtom);
  const [chosen, setChosen] = useState<HarnessName | null>(null);
  const [enablementOverlay, setEnablementOverlay] = useState<HarnessEnablementOverlay | null>(null);
  const checkHarnesses = useAtomSet(checkHarnessesAtom, { mode: "promiseExit" });
  const checkResult = useAtomValue(checkHarnessesAtom);
  const setEnabled = useAtomSet(setHarnessEnabledAtom, { mode: "promiseExit" });
  const enablement = useAtomValue(setHarnessEnabledAtom);
  const [checkSubmission, setCheckSubmission] = useState<HarnessCheckSubmission | null>(null);
  const [mutationSubmission, setMutationSubmission] = useState<ProviderMutationSubmission | null>(null);

  const board = BoardResult.$is("Success")(boardResult) ? boardResult.board : null;
  const queriedReadiness = readinessResult._tag === "Success" ? readinessResult.value : null;
  const readiness = board?.harnesses ?? queriedReadiness;
  const catalogs = catalogResult._tag === "Success" ? catalogResult.value : null;
  const boardControlStore = board?.controlStore ?? null;
  const { controlStore, settled } = harnessEnablementView(boardControlStore, enablementOverlay);
  if (settled) setEnablementOverlay(null);
  const providers = applyHarnessEnablement(harnessItems(readiness, catalogs), controlStore);
  const checkState = harnessCheckState(readiness?.checkedAtMillis ?? null, checkResult, checkSubmission);
  if (checkState.settled) setCheckSubmission(null);
  const mutationResult = mutationSubmission?.kind === "check" ? checkResult : enablement;
  const value: ProvidersValue = {
    state: {
      providers,
      selected: providers.find((item) => item.harness === chosen) ?? providers[0],
      checkedAtMillis: readiness?.checkedAtMillis ?? null,
      load: loadState(catalogs !== null, catalogResult._tag === "Failure"),
      mutationFailure: providerMutationFailure(mutationResult, mutationSubmission),
    },
    actions: {
      select: setChosen,
      check: () => {
        setCheckSubmission({
          baselineCheckedAtMillis: readiness?.checkedAtMillis ?? null,
          previousResult: checkResult,
        });
        setMutationSubmission({
          kind: "check",
          failureTitle: "Cogwork could not check these providers.",
          previousResult: checkResult,
        });
        void checkHarnesses({ payload: undefined });
      },
      setEnabled: (harness, enabled) => {
        setMutationSubmission({
          kind: "enablement",
          failureTitle: "Cogwork could not change this provider.",
          previousResult: enablement,
        });
        void setEnabled({ payload: { harness, enabled } }).then((exit) => {
          if (!Exit.isSuccess(exit)) return;
          setEnablementOverlay({ base: boardControlStore, updated: exit.value });
        });
      },
    },
    meta: { checking: checkState.checking, changing: enablement.waiting },
  };
  return <ProvidersContext value={value}>{children}</ProvidersContext>;
}
