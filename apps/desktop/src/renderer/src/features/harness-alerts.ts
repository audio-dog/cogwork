import {
  type HarnessName,
  type HarnessReadiness,
  HarnessState,
  ParkReason,
  type WorkflowPark,
  type WorkflowRecord,
} from "@cogwork/contracts";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import { providerLabel } from "./provider-presentation";

export interface HarnessAlert {
  readonly harness: HarnessName;
  readonly key: string;
  readonly title: string;
  readonly signIn: string | null;
  readonly detail: string | null;
  readonly parked: number;
}

const harnessProblem = (label: string) =>
  HarnessState.match({
    Ready: () => null,
    NotSignedIn: ({ signIn }) => ({
      problem: "is not signed in",
      signIn: signIn?.command ?? null,
      detail: signIn ? null : `Sign in with the ${label} CLI.`,
    }),
    NotInstalled: ({ diagnostic }) => ({ problem: "is not installed", signIn: null, detail: diagnostic }),
    UnsupportedVersion: ({ requirement }) => ({
      problem: "version is not supported",
      signIn: null,
      detail: requirement ? `Needs ${requirement}` : null,
    }),
    Unavailable: () => null,
    Unknown: () => null,
  });

const enabledOperations = (workflows: ReadonlyArray<WorkflowRecord>, defaultHarness: HarnessName | null) =>
  workflows.flatMap(({ id, enabled, publishedCopy }) =>
    enabled && publishedCopy
      ? publishedCopy.operations.map((operation) => ({
          workflow: id,
          operation: operation.id,
          harness: operation.model.harness ?? defaultHarness,
        }))
      : [],
  );

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));

export const harnessAlerts = ({
  workflows,
  defaultHarness,
  readiness,
  parks,
  dismissed,
}: {
  readonly workflows: ReadonlyArray<WorkflowRecord>;
  readonly defaultHarness: HarnessName | null;
  readonly readiness: HarnessReadiness | null;
  readonly parks: ReadonlyArray<WorkflowPark>;
  readonly dismissed: Readonly<Record<string, string>>;
}) => {
  const operations = enabledOperations(workflows, defaultHarness);
  const alertsFor = ({ harness, enabled, state }: HarnessReadiness["harnesses"][number]) => {
    const label = providerLabel(harness);
    const problem = harnessProblem(label)(state);
    if (!problem) return [];
    const used = operations.filter((operation) => operation.harness === harness);
    const key = Option.getOrElse(encodeJson([state._tag, problem.signIn, problem.detail]), () => state._tag);
    const isSilent = !enabled || used.length === 0 || dismissed[harness] === key;
    if (isSilent) return [];
    const parked = parks.filter(
      (park) =>
        ParkReason.guards.MissingOperation(park.reason) &&
        used.some(({ workflow, operation }) => workflow === park.workflow && operation === park.operation),
    ).length;
    const alert: HarnessAlert = {
      harness,
      key,
      title: `${label} ${problem.problem}`,
      signIn: problem.signIn,
      detail: problem.detail,
      parked,
    };
    return [alert];
  };
  return (readiness?.harnesses ?? []).flatMap(alertsFor);
};
