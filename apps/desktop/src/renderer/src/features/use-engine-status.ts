import { RegistryContext, useAtomValue } from "@effect/atom-react";
import * as Atom from "effect/reactivity/Atom";
import { use } from "react";

import type { EngineStatus } from "../../../shared/ipc";
import { reportRendererError } from "./report-error";

export type EngineStatusValue = EngineStatus | "unknown";

const engineRestartingAtom = Atom.keepAlive(Atom.make(false));

const heldWhileRestarting = (status: EngineStatusValue) => status === "stopped" || status === "unknown";

const watchEngineStatus = (get: Atom.AtomContext): EngineStatusValue => {
  const report = (next: EngineStatusValue) => get.set(engineStatusAtom, next);
  void window.cogwork.getEngineStatus().then(report);
  get.addFinalizer(window.cogwork.onEngineStatus(report));
  return "unknown";
};

const acceptEngineStatus = (ctx: Atom.WriteContext<EngineStatusValue>, next: EngineStatusValue) => {
  if (ctx.get(engineRestartingAtom) && heldWhileRestarting(next)) return;
  ctx.setSelf(next);
};

export const engineStatusAtom: Atom.Writable<EngineStatusValue> = Atom.writable(
  watchEngineStatus,
  acceptEngineStatus,
);

export function useEngineStatus() {
  const registry = use(RegistryContext);
  const status = useAtomValue(engineStatusAtom);
  const isRestarting = useAtomValue(engineRestartingAtom);

  const setStatus = (next: EngineStatusValue) => registry.set(engineStatusAtom, next);
  const setRestarting = (next: boolean) => registry.set(engineRestartingAtom, next);
  const restarting = () => registry.get(engineRestartingAtom);
  const syncStatus = () => window.cogwork.getEngineStatus().then(setStatus);
  const recoverStatus = (error: unknown) => {
    reportRendererError(error, "engine-toggle");
    return syncStatus();
  };
  const applyStatus = (transition: Promise<EngineStatus>) => transition.then(setStatus).catch(recoverStatus);

  const setEnabled = (enabled: boolean) => {
    if (restarting()) return;
    return applyStatus(window.cogwork.setEngineEnabled(enabled));
  };

  const restart = () => {
    if (restarting()) return;
    setRestarting(true);
    let failed = false;
    return window.cogwork
      .setEngineEnabled(false)
      .then(() => window.cogwork.setEngineEnabled(true))
      .then(setStatus)
      .catch((error) => {
        failed = true;
        reportRendererError(error, "engine-restart");
      })
      .finally(() => {
        setRestarting(false);
      })
      .then(() => (failed ? syncStatus() : undefined));
  };

  return { status, isRestarting, setEnabled, restart };
}

export type EnginePhase = "off" | "starting" | "up" | "failed";

const enginePhaseByStatus: Record<EngineStatusValue, EnginePhase> = {
  unknown: "off",
  stopped: "off",
  starting: "starting",
  running: "up",
  adopted: "up",
  failed: "failed",
};

export const enginePhase = (status: EngineStatusValue): EnginePhase => enginePhaseByStatus[status];
