// PROTOTYPE (#1781), not for a pull request.
import { toFixed, toMachine } from "../fake/format.mjs";
import { patchSdkSource } from "./sdk-background-patch.mjs";
import { recordedSdk, recordingWriter } from "./sdk-recorder.mjs";
import { FIXED_KEY } from "./sdk-surface.mjs";

const FIXED_STATE = "/cogwork-fixed/state";

/** The state folder goes first: it can be below the home folder, which `toFixed` replaces. */
const fixedValues = ({ work, state, secrets }) => ({
  toFixed: (text) =>
    toFixed(
      secrets.reduce((result, secret) => result.replaceAll(secret, FIXED_KEY), text).replaceAll(state, FIXED_STATE),
      work,
    ),
  toMachine: (text) => toMachine(text, work).replaceAll(FIXED_STATE, state),
});

/** `machine`: the work folder, the state folder and the secrets of this run, which a Recording must not hold. */
export const loadSdk = async (machine) => {
  const fixed = fixedValues(machine);
  const recording = process.env.FAKE_HARNESS_RECORDING;
  if (recording) return (await import("../fake/cursor-sdk-replay.mjs")).replayedSdk(recording, fixed);
  patchSdkSource();
  return recordedSdk(await import("@cursor/sdk"), recordingWriter(process.env.CURSOR_SDK_RECORD_TO, fixed.toFixed));
};
