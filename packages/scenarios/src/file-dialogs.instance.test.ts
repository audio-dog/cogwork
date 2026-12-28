import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import type { ChooseFolderVerbs } from "./abilities/choose-folder.mjs";
import type { FileDialog, FileDialogVerbs } from "./abilities/file-dialogs.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { addFileInput, clickFileInput, readFileInput, writeFiles } from "./file-dialogs-probe.mjs";
import { removeFolder } from "./start-cogwork-probe.mjs";
import { applicationOf, type Cogwork } from "./start-cogwork.mjs";

type DialogCogwork = Cogwork & ChooseFolderVerbs & FileDialogVerbs;

const cancelledOpen = { canceled: true, filePaths: [] };
const cancelledSave = { canceled: true, filePath: "" };

const writeChosenFiles = () => Effect.promise(() => writeFiles(["mark.png", "logo.png"]));

const acquireFiles = () =>
  Effect.acquireRelease(writeChosenFiles(), ({ folder }) => Effect.promise(() => removeFolder(folder)));

const openDialog = (cogwork: Cogwork, properties: Array<"multiSelections" | "openDirectory" | "openFile">) =>
  Effect.promise(() =>
    applicationOf(cogwork).evaluate(
      ({ dialog }, given) => dialog.showOpenDialog({ properties: given }),
      properties,
    ),
  );

const saveDialog = (cogwork: Cogwork) =>
  Effect.promise(() => applicationOf(cogwork).evaluate(({ dialog }) => dialog.showSaveDialog({})));

const rejectionOf = (call: () => Promise<void>) =>
  Effect.promise(call).pipe(
    Effect.as({ message: "The call set an answer." }),
    Effect.catchDefect(Effect.succeed),
  );

const checkMainProcess = Effect.fn("checkMainProcess")(function* (
  cogwork: DialogCogwork,
  files: Array<string>,
) {
  yield* Effect.promise(() => cogwork.chooseFiles(files));
  assert.deepStrictEqual(yield* openDialog(cogwork, ["openDirectory"]), cancelledOpen);
  assert.deepStrictEqual(yield* openDialog(cogwork, ["openFile", "multiSelections"]), {
    canceled: false,
    filePaths: files,
  });
  yield* Effect.promise(() => cogwork.chooseFiles(files));
  assert.deepStrictEqual(yield* openDialog(cogwork, ["openFile"]), {
    canceled: false,
    filePaths: files.slice(0, 1),
  });
  yield* Effect.promise(() => cogwork.chooseFiles(files));
  yield* Effect.promise(() => cogwork.chooseFiles(null));
  assert.deepStrictEqual(yield* openDialog(cogwork, ["openFile"]), cancelledOpen);

  yield* Effect.promise(() => cogwork.chooseSavePath("/abs/theme.json"));
  assert.deepStrictEqual(yield* saveDialog(cogwork), { canceled: false, filePath: "/abs/theme.json" });
  assert.deepStrictEqual(yield* saveDialog(cogwork), cancelledSave);
});

const checkFileInput = Effect.fn("checkFileInput")(function* (
  { window, chooseFiles }: DialogCogwork,
  files: Array<string>,
) {
  const click = () => Effect.promise(() => clickFileInput(window, "probe-file"));
  const read = (eventCount: number) => Effect.promise(() => readFileInput(window, "probe-file", eventCount));
  yield* Effect.promise(() => addFileInput(window, { id: "probe-file" }));

  yield* Effect.promise(() => chooseFiles(null));
  yield* click();
  // The input that opened before this call keeps its cancel.
  yield* Effect.promise(() => chooseFiles(files));
  assert.deepStrictEqual(yield* read(1), { events: "cancel", names: [] });
  yield* click();
  assert.deepStrictEqual(yield* read(2), { events: "cancel change", names: ["mark.png"] });
  yield* click();
  assert.deepStrictEqual(yield* read(3), { events: "cancel change cancel", names: ["mark.png"] });
});

const checkFolder = Effect.fn("checkFolder")(function* (cogwork: DialogCogwork, folder: string) {
  const { window } = cogwork;
  yield* Effect.promise(() => cogwork.chooseFolder(folder));
  const chosen = { canceled: false, filePaths: [folder] };
  assert.deepStrictEqual(yield* openDialog(cogwork, ["openDirectory"]), chosen);
  assert.deepStrictEqual(yield* openDialog(cogwork, ["openDirectory"]), chosen);
  assert.deepStrictEqual(yield* openDialog(cogwork, ["openFile"]), cancelledOpen);
  assert.deepStrictEqual(yield* openDialog(cogwork, ["openFile", "openDirectory"]), cancelledOpen);

  yield* Effect.promise(() => addFileInput(window, { id: "probe-folder", webkitdirectory: true }));
  yield* Effect.promise(() => clickFileInput(window, "probe-folder"));
  const { names } = yield* Effect.promise(() => readFileInput(window, "probe-folder", 1));
  assert.sameMembers([...names], ["mark.png", "logo.png"]);
});

const checkRefusals = Effect.fn("checkRefusals")(function* (cogwork: DialogCogwork) {
  const refusals = [
    { call: () => cogwork.chooseFiles(["/abs/none.png"]), message: "There is no file /abs/none.png." },
    { call: () => cogwork.chooseFiles(["mark.png"]), message: "The path mark.png is not absolute." },
    {
      call: () => cogwork.chooseFiles([]),
      message: "`chooseFiles` needs one path or more, or `null`.",
    },
    { call: () => cogwork.chooseSavePath("theme.json"), message: "The path theme.json is not absolute." },
  ];
  for (const { call, message } of refusals) {
    assert.propertyVal(yield* rejectionOf(call), "message", message);
  }
});

const openFile: FileDialog = { kind: "open", multiple: false, folders: false };
const openFolder: FileDialog = { kind: "open", multiple: false, folders: true };
const saveFile: FileDialog = { kind: "save", multiple: false, folders: false };

describe("the file dialogs of an instance", () => {
  it.live("[AS-2339] answers each dialog of the main process and of a file input, and lists it", () =>
    Effect.gen(function* () {
      const chosen = yield* acquireFiles();
      const cogwork = yield* acquireCogwork<ChooseFolderVerbs & FileDialogVerbs>();
      yield* checkMainProcess(cogwork, chosen.files);
      yield* checkFileInput(cogwork, chosen.files);
      yield* checkFolder(cogwork, chosen.folder);
      yield* checkRefusals(cogwork);
      assert.deepStrictEqual(yield* Effect.promise(() => cogwork.fileDialogs()), [
        openFolder,
        { ...openFile, multiple: true },
        openFile,
        openFile,
        saveFile,
        saveFile,
        openFile,
        openFile,
        openFile,
        openFolder,
        openFolder,
        openFile,
        openFolder,
        openFolder,
      ]);
    }),
  );
});
