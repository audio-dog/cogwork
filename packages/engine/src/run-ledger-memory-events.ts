import type { RunEvent, RunId, RunRecord, RunSummary, SessionId } from "@cogwork/contracts";

export type MemoryEvents = ReadonlyMap<RunId, ReadonlyArray<RunEvent>>;

const eventCountOf = (events: MemoryEvents, runId: RunId) => events.get(runId)?.length ?? 0;

export const summaryOf =
  (events: MemoryEvents) =>
  (run: RunRecord): RunSummary => ({
    ...run,
    eventCount: eventCountOf(events, run.id),
    eventsPrunedAtMillis: null,
  });

export const summarize = (
  runs: ReadonlyArray<RunRecord>,
  events: MemoryEvents,
  limit: number,
): ReadonlyArray<RunSummary> =>
  [...runs]
    .sort((a, b) => b.startedAtMillis - a.startedAtMillis)
    .slice(0, limit)
    .map(summaryOf(events));

export const summarizeRunning = (runs: ReadonlyArray<RunRecord>, events: MemoryEvents) =>
  [...runs]
    .filter((run) => run.status === "running")
    .sort((a, b) => b.startedAtMillis - a.startedAtMillis)
    .map(summaryOf(events));

const launchDeclined = (run: RunRecord) => run.status === "declined" && run.usage?.totalTokens === 0;

export const launchedSince = (sinceMillis: number) => (run: RunRecord) =>
  run.startedAtMillis >= sinceMillis && !launchDeclined(run);

export const eventsForRun = (events: MemoryEvents, runId: RunId) => events.get(runId) ?? [];

export const eventsForSession = (
  runs: ReadonlyArray<RunRecord>,
  events: MemoryEvents,
  session: SessionId,
): ReadonlyArray<RunEvent> =>
  [...runs]
    .filter((run) => run.session === session)
    .sort((a, b) => a.startedAtMillis - b.startedAtMillis)
    .flatMap((run) => eventsForRun(events, run.id));
