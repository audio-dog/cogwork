import type { ControlStore, HarnessReadiness, WorkspaceId } from "@cogwork/contracts";
import { Alert, AlertDescription, AlertTitle } from "@cogwork/ui/components/alert";
import { Spinner } from "@cogwork/ui/components/spinner";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { RiAlertLine } from "@remixicon/react";
import * as AsyncResult from "effect/reactivity/AsyncResult";

import { harnessCatalogsAtom, harnessReadinessAtom, setOperationSettingAtom } from "../daemon/atoms";
import { BoardResult, useBoard } from "../features/activity-session";
import { daemonFailureMessage } from "../features/daemon-failure";
import {
  type AvailableHarnessCatalog,
  harnessCatalogLoad,
  operationSettingBatch,
} from "../features/operation-settings";
import { OperationSettings } from "./operation-settings";

export function LiveOperationSettings({
  controlStore,
  workspace,
  disabled,
}: {
  readonly controlStore: ControlStore | null;
  readonly workspace: WorkspaceId;
  readonly disabled: boolean;
}) {
  const boardResult = useBoard();
  const catalogResult = useAtomValue(harnessCatalogsAtom);
  const readinessResult = useAtomValue(harnessReadinessAtom);
  const catalogs = AsyncResult.isSuccess(catalogResult) ? catalogResult.value : null;
  const board = BoardResult.$is("Success")(boardResult) ? boardResult.board : null;
  const queriedReadiness = AsyncResult.isSuccess(readinessResult) ? readinessResult.value : null;
  const readiness = board?.harnesses ?? queriedReadiness;
  const load = harnessCatalogLoad(catalogs, AsyncResult.isFailure(catalogResult));

  if (load.status === "loading") {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner />
        Loading Harness catalogs…
      </div>
    );
  }

  if (load.status === "failed") {
    return (
      <Alert variant="destructive">
        <RiAlertLine />
        <AlertTitle>Could not load Harness catalogs</AlertTitle>
        <AlertDescription>Workspace operation settings are unchanged.</AlertDescription>
      </Alert>
    );
  }

  return (
    <LoadedOperationSettings
      controlStore={controlStore}
      workspace={workspace}
      catalogs={load.catalogs}
      readiness={readiness}
      disabled={disabled}
    />
  );
}

function LoadedOperationSettings({
  controlStore,
  workspace,
  catalogs,
  readiness,
  disabled,
}: {
  readonly controlStore: ControlStore | null;
  readonly workspace: WorkspaceId;
  readonly catalogs: ReadonlyArray<AvailableHarnessCatalog>;
  readonly readiness: HarnessReadiness | null;
  readonly disabled: boolean;
}) {
  const [writeResult, write] = useAtom(setOperationSettingAtom(workspace));

  return (
    <OperationSettings.Provider
      value={{
        state: { catalogs, controlStore, readiness, workspace },
        actions: {
          write: (updates) => write({ payload: { updates: operationSettingBatch(workspace, updates) } }),
        },
        meta: { disabled },
      }}
    >
      <OperationSettings.Rows />
      {AsyncResult.isFailure(writeResult) ? (
        <Alert variant="destructive">
          <RiAlertLine />
          <AlertTitle>Could not save that setting</AlertTitle>
          <AlertDescription>{daemonFailureMessage(writeResult.cause)}</AlertDescription>
        </Alert>
      ) : null}
    </OperationSettings.Provider>
  );
}
