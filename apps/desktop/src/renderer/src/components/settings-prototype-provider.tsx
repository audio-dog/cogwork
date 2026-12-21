// PROTOTYPE — throwaway (#1739).
import { useAtom, useAtomInitialValues } from "@effect/atom-react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { settingsPrototypeAtoms } from "../store/settings-prototype";
import { SettingsPrototypeContext, type SettingsPrototypeContextValue } from "./settings-prototype-context";
import {
  type FixtureProblem,
  fixtureProblems,
  initialSettingsFiles,
  prototypeProjects,
  settingsFilePath,
} from "./settings-prototype-data";
import { settingDefinitions, type SettingsPageId } from "./settings-prototype-definitions";
import { pageOf, settingsPages } from "./settings-prototype-pages";
import {
  isSetInWritableFile,
  levelProblems,
  removeSetting,
  type SettingsFiles,
  writeSetting,
} from "./settings-prototype-resolve";
import { settingsWords } from "./settings-prototype-words";

const removeFromMachine = (files: SettingsFiles, keys: ReadonlyArray<string>) =>
  keys.reduce((next, key) => removeSetting(next, null, key), files);

const turnedOn = (files: SettingsFiles, problem: FixtureProblem) =>
  problem.isOn(files) ? files : problem.toggle(files);

const filesWithProblems = (ids: string | undefined) => {
  const named = `${ids ?? ""}`.split(",");
  return fixtureProblems
    .filter((problem) => named.includes(problem.id))
    .reduce(turnedOn, initialSettingsFiles);
};

const levelProjectIdOf = (page: SettingsPageId, projectId: string | null) =>
  settingsPages[page].hasProjectSelector ? projectId : null;

const pageKeyOf = (page: SettingsPageId, projectId: string | null) =>
  `${page}:${levelProjectIdOf(page, projectId)}`;

export function SettingsPrototypeProvider({ children }: { children: ReactNode }) {
  const search = useSearch({ from: "/settings-prototype" });
  const page = pageOf(search.page);
  const selectedProject = prototypeProjects.find((project) => project.id === search.project) ?? null;
  const selectedProjectId = selectedProject?.id ?? null;
  const pageKey = pageKeyOf(page, selectedProjectId);
  useAtomInitialValues([
    [settingsPrototypeAtoms.files, filesWithProblems(search.problems)],
    [settingsPrototypeAtoms.jumpsByPage, search.jump === undefined ? {} : { [pageKey]: [search.jump] }],
  ]);
  const [files, setFiles] = useAtom(settingsPrototypeAtoms.files);
  const [notice, setNotice] = useAtom(settingsPrototypeAtoms.notice);
  const [jumpsByPage, setJumpsByPage] = useAtom(settingsPrototypeAtoms.jumpsByPage);
  const navigate = useNavigate({ from: "/settings-prototype" });

  const levelProjectId = levelProjectIdOf(page, selectedProjectId);
  const pageSettingKeysSetOnMachine = settingDefinitions
    .filter((definition) => definition.page === page && isSetInWritableFile(files, null, definition.key))
    .map((definition) => definition.key);
  const jumps = jumpsByPage[pageKey] ?? [];
  const recordArrival = (
    next: SettingsPageId,
    projectId: string | null,
    targetIds: ReadonlyArray<string>,
  ) => {
    const nextKey = pageKeyOf(next, projectId);
    const earlierJumps = nextKey === pageKey ? jumps : [];
    setJumpsByPage({ ...jumpsByPage, [nextKey]: [...earlierJumps, ...targetIds] });
  };

  const value: SettingsPrototypeContextValue = {
    state: {
      page,
      selectedProjectId,
      levelProjectId,
      jumpTargetId: search.jump ?? null,
      jumps,
      notice,
    },
    actions: {
      openPage: (next) => {
        recordArrival(next, selectedProjectId, []);
        return navigate({
          search: (current) => ({ ...current, page: next, jump: undefined }),
          replace: true,
        });
      },
      selectProject: (projectId) => {
        recordArrival(page, projectId, []);
        return navigate({
          search: (current) => ({ ...current, project: projectId ?? undefined, jump: undefined }),
          replace: true,
          resetScroll: false,
        });
      },
      jumpTo: (next, targetId) => {
        recordArrival(next, selectedProjectId, [targetId]);
        return navigate({
          search: (current) => ({ ...current, page: next, jump: targetId }),
          replace: true,
        });
      },
      clearJump: () =>
        navigate({
          search: (current) => ({ ...current, jump: undefined }),
          replace: true,
          resetScroll: false,
        }),
      setSetting: (key, next) => setFiles(writeSetting(files, levelProjectId, key, next)),
      resetSetting: (key) => setFiles(removeSetting(files, levelProjectId, key)),
      restorePageDefaults: () => setFiles(removeFromMachine(files, pageSettingKeysSetOnMachine)),
      openFile: (ref) =>
        setNotice({ id: (notice?.id ?? 0) + 1, text: settingsWords.openedFile(settingsFilePath(ref)) }),
      dismissNotice: () => setNotice(null),
      toggleFixtureProblem: (problem) => setFiles(problem.toggle(files)),
    },
    meta: {
      files,
      projects: prototypeProjects,
      selectedProject,
      problems: levelProblems(files, levelProjectId),
      pageSettingKeysSetOnMachine,
    },
  };

  return <SettingsPrototypeContext value={value}>{children}</SettingsPrototypeContext>;
}
