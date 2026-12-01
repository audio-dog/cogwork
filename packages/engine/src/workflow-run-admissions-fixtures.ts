import {
  Cause,
  ConnectionId,
  LineageId,
  RunPlanWorkContextComment,
  RunPlanWorkContextProse,
  WorkItemRef,
} from "@cogwork/contracts";

import type { TriggerAdmission } from "./trigger-observation-admission";
import { TriggerEventPayload } from "./trigger-source";
import {
  operation,
  scheduleEntry,
  siblingTrigger,
  trigger,
  workflow,
} from "./workflow-run-documents-fixtures";

export const admission: TriggerAdmission = {
  event: {
    key: WorkItemRef.cases.ScheduleInstant.make({ workflow, instantMillis: 1_000 }),
    revision: "1000",
    cause: Cause.cases.Unknown.make({}),
    atMillis: 1_000,
    entry: scheduleEntry,
    workspace: null,
    workContext: RunPlanWorkContextProse.make({
      body: "Slack conversation in #reviews\nPermalink: https://example.slack.com/message",
      comments: [
        RunPlanWorkContextComment.make({
          author: "Taylor",
          authorAssociation: null,
          body: "Please review this.",
          createdAtMillis: 900,
        }),
      ],
    }),
  },
  subscription: {
    workflow,
    trigger,
    operation,
    entry: scheduleEntry,
    parameters: [],
    filters: [],
    workspaces: [],
    catchUp: { since: 0 },
  },
  lineage: {
    root: LineageId.make("schedule:1000"),
    parent: null,
    hop: 0,
  },
};

export const granolaAdmission: TriggerAdmission = {
  ...admission,
  event: {
    ...admission.event,
    key: WorkItemRef.cases.GranolaNote.make({
      connection: ConnectionId.make("granola/person@example.com"),
      noteId: "note-1",
    }),
    revision: "2026-10-29T15:00:00.000Z",
    atMillis: Date.UTC(2026, 9, 29, 15),
    workContext: undefined,
    payload: TriggerEventPayload.cases.GranolaNote.make({
      title: "Weekly product sync",
      attendees: ["Taylor <taylor@example.com>", "Ari <ari@example.com>"],
      calendarEvent: "Weekly product sync · 2026-10-29 09:00 MDT",
      summary: "Decided to ship the smaller change.",
      transcript: "Taylor: Ship the smaller change.\nAri: Agreed.",
    }),
  },
};

export const siblingGranolaAdmission: TriggerAdmission = {
  ...granolaAdmission,
  subscription: { ...granolaAdmission.subscription, trigger: siblingTrigger },
};
