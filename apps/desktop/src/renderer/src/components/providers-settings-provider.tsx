import type { Board, HarnessName } from "@cogwork/contracts";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import * as Exit from "effect/Exit";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import { createContext, type ReactNode, use, useId } from "react";

import {
  checkHarnessesAtom,
  harnessCatalogsAtom,
  harnessReadinessAtom,
  setHarnessEnabledAtom,
} from "../daemon/atoms";
import { BoardResult, boardResultAtom } from "../features/activity-session";
import { daemonFailureMessage } from "../features/daemon-failure";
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

export const harnessCheckState = (
  checkedAtMillis: number | null,
  result: AsyncResult.AsyncResult<unknown, unknown>,
  submission: HarnessCheckSubmission | null,
) => {
  const published = submission !== null && checkedAtMillis !== submission.baselineCheckedAtMillis;
  const requestFailed =
    submission !== null && result !== submission.previousResult && AsyncResult.isFailure(result);
  const settled = published || requestFailed;
  const checking = submission === null ? result.waiting : !settled;
  return { checking, settled };
};

export const providerMutationFailure = (
  result: AsyncResult.AsyncResult<unknown, unknown>,
  submission: ProviderMutationSubmission | null,
): ProviderMutationFailure | null =>
  submission !== null && result !== submission.previousResult && AsyncResult.isFailure(result)
    ? { title: submission.failureTitle, message: daemonFailureMessage(result.cause) }
    : null;

const chosenHarnessAtom = Atom.family((_instance: string) => Atom.make<HarnessName | null>(null));

type Read = <A>(atom: Atom.Atom<A>) => A;

const liveBoardOf = (result: BoardResult) => (BoardResult.$is("Success")(result) ? result.board : null);

const readinessOf = (board: Board | null, readinessResult: Atom.Type<typeof harnessReadinessAtom>) =>
  board?.harnesses ?? (AsyncResult.isSuccess(readinessResult) ? readinessResult.value : null);

const unsettledOverlay = (read: Read, overlay: HarnessEnablementOverlay | null) =>
  harnessEnablementView(liveBoardOf(read(boardResultAtom))?.controlStore ?? null, overlay).settled
    ? null
    : overlay;

const unsettledCheck = (read: Read, submission: HarnessCheckSubmission | null) =>
  harnessCheckState(
    readinessOf(liveBoardOf(read(boardResultAtom)), read(harnessReadinessAtom))?.checkedAtMillis ?? null,
    read(checkHarnessesAtom),
    submission,
  ).settled
    ? null
    : submission;

const settlingAtom = <A,>(unsettled: (read: Read, value: A | null) => A | null) =>
  Atom.writable(
    (get) => unsettled(get, Option.getOrNull(get.self<A | null>())),
    (ctx, value: A | null) => ctx.setSelf(unsettled((atom) => ctx.get(atom), value)),
  );

const enablementOverlayAtom = Atom.family((_instance: string) => settlingAtom(unsettledOverlay));
const checkSubmissionAtom = Atom.family((_instance: string) => settlingAtom(unsettledCheck));
const mutationSubmissionAtom = Atom.family((_instance: string) =>
  Atom.make<ProviderMutationSubmission | null>(null),
);

export function Providers({ children }: { readonly children: ReactNode }) {
  const boardResult = useAtomValue(boardResultAtom);
  const catalogResult = useAtomValue(harnessCatalogsAtom);
  const readinessResult = useAtomValue(harnessReadinessAtom);
  const instance = useId();
  const [chosen, setChosen] = useAtom(chosenHarnessAtom(instance));
  const [enablementOverlay, setEnablementOverlay] = useAtom(enablementOverlayAtom(instance));
  const checkHarnesses = useAtomSet(checkHarnessesAtom, { mode: "promiseExit" });
  const checkResult = useAtomValue(checkHarnessesAtom);
  const setEnabled = useAtomSet(setHarnessEnabledAtom, { mode: "promiseExit" });
  const enablement = useAtomValue(setHarnessEnabledAtom);
  const [checkSubmission, setCheckSubmission] = useAtom(checkSubmissionAtom(instance));
  const [mutationSubmission, setMutationSubmission] = useAtom(mutationSubmissionAtom(instance));

  const board = liveBoardOf(boardResult);
  const readiness = readinessOf(board, readinessResult);
  const catalogs = AsyncResult.isSuccess(catalogResult) ? catalogResult.value : null;
  const boardControlStore = board?.controlStore ?? null;
  const { controlStore } = harnessEnablementView(boardControlStore, enablementOverlay);
  const providers = applyHarnessEnablement(harnessItems(readiness, catalogs), controlStore);
  const checkState = harnessCheckState(readiness?.checkedAtMillis ?? null, checkResult, checkSubmission);
  const mutationResult = mutationSubmission?.kind === "check" ? checkResult : enablement;
  const value: ProvidersValue = {
    state: {
      providers,
      selected: providers.find((item) => item.harness === chosen) ?? providers[0],
      checkedAtMillis: readiness?.checkedAtMillis ?? null,
      load: loadState(catalogs !== null, AsyncResult.isFailure(catalogResult)),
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
          if (Exit.isSuccess(exit)) setEnablementOverlay({ base: boardControlStore, updated: exit.value });
        });
      },
    },
    meta: { checking: checkState.checking, changing: enablement.waiting },
  };
  return <ProvidersContext value={value}>{children}</ProvidersContext>;
}
