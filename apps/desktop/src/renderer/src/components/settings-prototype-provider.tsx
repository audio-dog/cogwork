// PROTOTYPE — throwaway (#1739).
import { useAtom } from "@effect/atom-react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { problemsPageParam, settingsPrototypeAtoms, variantOf } from "../store/settings-prototype";
import { SettingsPrototypeContext, type SettingsPrototypeContextValue } from "./settings-prototype-context";
import { prototypeProjects, settingsFilePath } from "./settings-prototype-data";
import { settingDefinitions } from "./settings-prototype-definitions";
import { pageOf, settingsPages } from "./settings-prototype-pages";
import {
  isSetInWritableFile,
  levelProblems,
  removeSetting,
  type SettingsFiles,
  writeSetting,
} from "./settings-prototype-resolve";
import { settingsWords } from "./settings-prototype-words";

const removeFromProjects = (files: SettingsFiles, key: string, projectIds: ReadonlyArray<string>) =>
  projectIds.reduce((next, projectId) => removeSetting(next, projectId, key), files);

const removeFromMachine = (files: SettingsFiles, keys: ReadonlyArray<string>) =>
  keys.reduce((next, key) => removeSetting(next, null, key), files);

export function SettingsPrototypeProvider({ children }: { children: ReactNode }) {
  const [files, setFiles] = useAtom(settingsPrototypeAtoms.files);
  const [notice, setNotice] = useAtom(settingsPrototypeAtoms.notice);
  const search = useSearch({ from: "/settings-prototype" });
  const navigate = useNavigate({ from: "/settings-prototype" });

  const page = pageOf(search.page);
  const problemVariant = variantOf(search.problem);
  const wordsVariant = variantOf(search.words);
  const words = settingsWords[wordsVariant];
  const selectedProject = prototypeProjects.find((project) => project.id === search.project) ?? null;
  const selectedProjectId = selectedProject?.id ?? null;
  const levelProjectId = settingsPages[page].hasProjectSelector ? selectedProjectId : null;
  const pageSettingKeysSetOnMachine = settingDefinitions
    .filter((definition) => definition.page === page && isSetInWritableFile(files, null, definition.key))
    .map((definition) => definition.key);

  const value: SettingsPrototypeContextValue = {
    state: {
      page,
      selectedProjectId,
      levelProjectId,
      jumpTargetId: search.jump ?? null,
      problemVariant,
      wordsVariant,
      showsProblemsPage: search.page === problemsPageParam && problemVariant === "C",
      notice,
    },
    actions: {
      openPage: (next) =>
        navigate({ search: (current) => ({ ...current, page: next, jump: undefined }), replace: true }),
      openProblemsPage: () =>
        navigate({
          search: (current) => ({ ...current, page: problemsPageParam, jump: undefined }),
          replace: true,
        }),
      selectProject: (projectId) =>
        navigate({
          search: (current) => ({ ...current, project: projectId ?? undefined, jump: undefined }),
          replace: true,
          resetScroll: false,
        }),
      jumpTo: (next, targetId) =>
        navigate({ search: (current) => ({ ...current, page: next, jump: targetId }), replace: true }),
      clearJump: () =>
        navigate({
          search: (current) => ({ ...current, jump: undefined }),
          replace: true,
          resetScroll: false,
        }),
      setSetting: (key, next) => setFiles(writeSetting(files, levelProjectId, key, next)),
      resetSetting: (key) => setFiles(removeSetting(files, levelProjectId, key)),
      resetProjectOverrides: (key, projectIds) => setFiles(removeFromProjects(files, key, projectIds)),
      restorePageDefaults: () => setFiles(removeFromMachine(files, pageSettingKeysSetOnMachine)),
      openFile: (ref) =>
        setNotice({ id: (notice?.id ?? 0) + 1, text: words.openedFile(settingsFilePath(ref)) }),
      dismissNotice: () => setNotice(null),
      setProblemVariant: (variant) =>
        navigate({ search: (current) => ({ ...current, problem: variant }), replace: true }),
      setWordsVariant: (variant) =>
        navigate({ search: (current) => ({ ...current, words: variant }), replace: true }),
      toggleFixtureProblem: (problem) => setFiles(problem.toggle(files)),
    },
    meta: {
      files,
      projects: prototypeProjects,
      selectedProject,
      words,
      problems: levelProblems(files, levelProjectId),
      pageSettingKeysSetOnMachine,
    },
  };

  return <SettingsPrototypeContext value={value}>{children}</SettingsPrototypeContext>;
}
