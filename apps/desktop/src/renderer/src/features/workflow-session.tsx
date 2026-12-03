import {
  type ConnectionOverview,
  type ControlStore,
  type HarnessCatalog,
  type HarnessReadiness,
  type MachineReadiness,
  NeedIdentity,
  type WorkflowCatalog,
  type WorkflowDocument,
  type WorkflowId,
  type WorkflowRecord,
  type WorkflowTemplate,
} from "@cogwork/contracts";
import { useAtom, useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react";
import { useUpdateEffect } from "@react-hookz/web";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import { createContext, type ReactNode, use, useId } from "react";

import { useConfiguration } from "../components/configuration-provider";
import {
  createWorkflowAtom,
  deleteWorkflowAtom,
  harnessCatalogsAtom,
  switchWorkflowAtom,
  workflowCatalogAtom,
  workflowsAtom,
  workflowTemplatesAtom,
} from "../daemon/atoms";
import { useActivitySession } from "./activity-session";
import { authorityLabel, type Contribution } from "./configuration-model";
import { DesktopNotificationCoordinator } from "./desktop-notifications";
import { reportRendererError } from "./report-error";
import { workspaceStateLabel } from "./workspace-record";

export interface WorkflowClient {
  readonly create: (document: WorkflowDocument) => Promise<WorkflowRecord>;
  readonly switchEnabled: (id: WorkflowId, enabled: boolean) => Promise<WorkflowRecord>;
  readonly delete: (id: WorkflowId) => Promise<WorkflowId>;
}

export const enableNotificationsWhenOn = (workflow: WorkflowRecord) => {
  if (!workflow.enabled) return workflow;
  window.cogwork.notifications.enable().catch((error) => reportRendererError(error, "desktop notifications"));
  return workflow;
};

export interface WorkflowHarnesses {
  readonly catalogs: ReadonlyArray<HarnessCatalog> | null;
  readonly readiness: HarnessReadiness | null;
  readonly controlStore: ControlStore | null;
}

export const NeedKind = ["mcp-server", "skill", "subagent", "hook", "connection"] as const;
export type NeedKind = (typeof NeedKind)[number];

/** Something an Operation can require, by the concrete identity the engine checks. */
export interface NeedChoice {
  readonly identity: NeedIdentity;
  readonly kind: NeedKind;
  readonly name: string;
  readonly source: string;
}

export interface WorkflowSessionState {
  readonly workflows: ReadonlyArray<WorkflowRecord>;
  readonly catalog: WorkflowCatalog | null;
  readonly machine: MachineReadiness | null;
  readonly workspaceLabels: ReadonlyMap<string, string>;
  readonly templates: ReadonlyArray<WorkflowTemplate>;
  readonly harnesses: WorkflowHarnesses;
  readonly needs: ReadonlyArray<NeedChoice>;
  readonly loading: boolean;
}

const isNeedKind = (kind: string): kind is NeedKind => NeedKind.some((candidate) => candidate === kind);

export const needChoices = (
  contributions: ReadonlyArray<Contribution>,
  connections: ConnectionOverview | null,
) => {
  const fromContributions = contributions.flatMap(({ id, kind, localName, authority }) =>
    isNeedKind(kind)
      ? [{ identity: NeedIdentity.make(id), kind, name: localName, source: authorityLabel(authority) }]
      : [],
  );
  const fromConnections = (connections?.connections ?? []).flatMap(({ connection }) =>
    connection === null
      ? []
      : [
          {
            identity: NeedIdentity.make(connection.id),
            kind: "connection" as const,
            name: `${connection.system} · ${connection.account}`,
            source: "",
          },
        ],
  );
  return [...fromContributions, ...fromConnections].filter(
    (need, index, needs) => needs.findIndex(({ identity }) => identity === need.identity) === index,
  );
};

interface WorkflowSessionValue {
  readonly state: WorkflowSessionState;
  readonly actions: WorkflowClient;
  readonly meta: { readonly unreadable: ReadonlyArray<{ readonly id: string; readonly message: string }> };
}

const WorkflowSessionContext = createContext<WorkflowSessionValue | null>(null);

export function WorkflowProvider({
  value,
  children,
}: {
  readonly value: WorkflowSessionValue;
  readonly children: ReactNode;
}) {
  return <WorkflowSessionContext value={value}>{children}</WorkflowSessionContext>;
}

export const workflowProviderValue = (
  state: WorkflowSessionState,
  client: WorkflowClient,
  unreadable: WorkflowSessionValue["meta"]["unreadable"] = [],
) => ({ state, actions: client, meta: { unreadable } });

export function useWorkflowSession() {
  const value = use(WorkflowSessionContext);
  if (!value) throw new Error("useWorkflowSession must render inside WorkflowProvider");
  return value;
}

const successValue = <Value, E>(result: AsyncResult.AsyncResult<Value, E>) =>
  AsyncResult.isSuccess(result) ? (result.value ?? null) : null;

type WorkflowRecords = ReadonlyMap<WorkflowId, WorkflowRecord>;

const keepNewest = (records: WorkflowRecords, workflow: WorkflowRecord) => {
  const current = records.get(workflow.id);
  const isNewest = current === undefined || workflow.workingRevision >= current.workingRevision;
  return isNewest ? new Map(records).set(workflow.id, workflow) : records;
};

const mergeWorkflowRecords = (...groups: ReadonlyArray<ReadonlyArray<WorkflowRecord>>) =>
  groups.flat().reduce<WorkflowRecords>(keepNewest, new Map());

const unobservedWorkflows = (created: WorkflowRecords, observed: WorkflowRecords) => {
  const pending = new Map([...created].filter(([id]) => !observed.has(id)));
  return pending.size === created.size ? created : pending;
};

const withoutWorkflow = (created: WorkflowRecords, id: WorkflowId) => {
  if (!created.has(id)) return created;
  const pending = new Map(created);
  pending.delete(id);
  return pending;
};

const createdWorkflowsAtom = Atom.family((_instance: string) => Atom.make<WorkflowRecords>(new Map()));

export function DaemonWorkflowProvider({ children }: { readonly children: ReactNode }) {
  const session = useActivitySession();
  const [createdWorkflows, setCreatedWorkflows] = useAtom(createdWorkflowsAtom(useId()));
  const configuration = useConfiguration();
  const listed = useAtomValue(workflowsAtom);
  const harnessCatalogs = useAtomValue(harnessCatalogsAtom);
  const catalogResult = useAtomValue(workflowCatalogAtom);
  const refreshCatalog = useAtomRefresh(workflowCatalogAtom);
  useUpdateEffect(refreshCatalog, [refreshCatalog, session.workflowInputsRevision]);
  const templatesResult = useAtomValue(workflowTemplatesAtom);
  const create = useAtomSet(createWorkflowAtom, { mode: "promise" });
  const switchEnabled = useAtomSet(switchWorkflowAtom, { mode: "promise" });
  const deleteWorkflow = useAtomSet(deleteWorkflowAtom, { mode: "promise" });
  const queried = successValue(listed);
  const catalog = successValue(catalogResult);
  const templates = successValue(templatesResult);
  const queriedWorkflows = session.seed ? (queried?.workflows ?? []) : [];
  const observedWorkflows = mergeWorkflowRecords(queriedWorkflows, [...session.workflows.values()]);
  const createdBeforeEvent = [...unobservedWorkflows(createdWorkflows, observedWorkflows).values()];
  const workflows = [...observedWorkflows.values(), ...createdBeforeEvent];
  useUpdateEffect(() => {
    setCreatedWorkflows((current) => unobservedWorkflows(current, observedWorkflows));
  }, [queried?.workflows, session.workflows]);
  const rememberCreated = (workflow: WorkflowRecord) => {
    setCreatedWorkflows((current) => new Map(current).set(workflow.id, workflow));
    return workflow;
  };
  const forgetDeleted = (deleted: WorkflowId) => {
    setCreatedWorkflows((current) => withoutWorkflow(current, deleted));
    return deleted;
  };
  const client: WorkflowClient = {
    create: (document) => create({ payload: { document } }).then(rememberCreated),
    switchEnabled: (id, enabled) =>
      switchEnabled({ payload: { id, enabled } }).then(({ workflow }) => enableNotificationsWhenOn(workflow)),
    delete: (id) => deleteWorkflow({ payload: { id } }).then(forgetDeleted),
  };
  const value = workflowProviderValue(
    {
      workflows,
      catalog: catalog?.catalog ?? null,
      machine: catalog?.machine ?? null,
      workspaceLabels: new Map(
        [...session.board.workspaces].map(([id, workspace]) => [id, workspaceStateLabel(workspace)]),
      ),
      templates: templates ?? [],
      harnesses: {
        catalogs: successValue(harnessCatalogs),
        readiness: session.board.harnesses,
        controlStore: session.board.controlStore,
      },
      needs: needChoices(configuration.state.picture.contributions, session.board.connections),
      loading: AsyncResult.isInitial(listed) || AsyncResult.isInitial(catalogResult),
    },
    client,
    queried?.unreadable ?? [],
  );
  return (
    <WorkflowProvider value={value}>
      <DesktopNotificationCoordinator workflows={workflows} activityOrdinal={session.ordinal} />
      {children}
    </WorkflowProvider>
  );
}
