import { initialBoard } from "@cogwork/contracts";
import { describe, expect, it } from "vitest";

import { BoardResult } from "./activity-session";
import { type BrokenReason, brokenReason, type Treatment, treatmentFor } from "./engine-gate";
import type { EnginePhase } from "./use-engine-status";

const initial = BoardResult.Initial();
const failure = BoardResult.Failure();
const success = BoardResult.Success({ board: initialBoard, previews: new Map() });

describe("treatmentFor", () => {
  it.each<{ phase: EnginePhase; board: BoardResult; treatment: Treatment }>([
    { phase: "off", board: initial, treatment: "off" },
    { phase: "off", board: failure, treatment: "off" },
    { phase: "off", board: success, treatment: "off" },
    { phase: "failed", board: initial, treatment: "broken" },
    { phase: "failed", board: failure, treatment: "broken" },
    { phase: "failed", board: success, treatment: "broken" },
    { phase: "starting", board: initial, treatment: "connecting" },
    { phase: "starting", board: failure, treatment: "connecting" },
    { phase: "starting", board: success, treatment: "connecting" },
    { phase: "up", board: success, treatment: "live" },
    { phase: "up", board: initial, treatment: "connecting" },
    { phase: "up", board: failure, treatment: "broken" },
  ])(
    "is $treatment when the engine is $phase and the stream is $board._tag",
    ({ phase, board, treatment }) => {
      expect(treatmentFor(phase, board)).toBe(treatment);
    },
  );
});

describe("brokenReason", () => {
  it.each<{ phase: EnginePhase; reason: BrokenReason }>([
    { phase: "failed", reason: "engine-failed" },
    { phase: "off", reason: "daemon-unreachable" },
    { phase: "starting", reason: "daemon-unreachable" },
    { phase: "up", reason: "daemon-unreachable" },
  ])("names $reason when the phase is $phase", ({ phase, reason }) => {
    expect(brokenReason(phase)).toBe(reason);
  });
});
