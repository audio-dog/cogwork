# Projects

A **Project** is a folder that a person registers in Cogwork. It holds one Repository, many, or none
(ADR 0049). This area has the ways to get a Project: add a folder, start a new one, and clone one. It
also has the publish of a local Repository to GitHub. The other parts are on the page Projects of
Settings: the Repositories of a Project, its pin and its archive mark, its icon, and its actions. The
last part is the Project file, which the people of a Project commit with the code. The name, the
removal and the import of Projects are in the area of the Project settings.

The words are those of the glossaries. An **External folder** is a folder outside the Project folder
that a person added to the Project (ADR 0060). A **Project action** is a named shell command
(ADR 0069).

## Add a Project

A person gives Cogwork a folder, and the agents can then work in it. The Add Project browser has no UI
prototype, so its UI comes from t3code.

<!-- decisions:features PJ-01 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-01** (feature, In, chat only, proof: scenario) Add a Project (a folder) · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The person selects a folder, drops a folder on the sidebar, or runs `t3 app <path>`.
  - Files of t3code to read before the build
    - `.repos/t3code/apps/web/src/components/CommandPalette.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPalette.logic.ts`
    - `.repos/t3code/apps/web/src/components/CommandPaletteAddProject.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPaletteContent.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarFolderDrop.tsx`
    - `.repos/t3code/apps/web/src/hooks/useOpenLocalWorkspace.ts`
    - `.repos/t3code/apps/web/src/desktopAppActivation.ts`
    - `.repos/t3code/packages/client-runtime/src/operations/projects.ts`
    - `.repos/t3code/apps/server/src/project/ProjectMutation.ts`
    - `.repos/t3code/apps/server/src/project/ProjectService.ts`
    - `.repos/t3code/apps/server/src/project/worktreeContainer.ts`
    - `.repos/t3code/apps/server/src/mcp/toolkits/project/handlers.ts`
    - `.repos/t3code/packages/client-runtime/src/state/filesystem.ts`
  - Acceptance lines
    - In [projects-add-2.md](projects-add-2.md): PJ-01.1, PJ-01.2, PJ-01.3, PJ-01.4, PJ-01.5, PJ-01.6, PJ-01.7, PJ-01.8, PJ-01.9, PJ-01.10, PJ-01.11, PJ-01.12, PJ-01.13, PJ-01.14, PJ-01.15, PJ-01.16, PJ-01.17, PJ-01.18, PJ-01.19, PJ-01.20, PJ-01.21, PJ-01.22, PJ-01.23, PJ-01.24, PJ-01.25, PJ-01.26, PJ-01.27, PJ-01.28, PJ-01.29, PJ-01.33, PJ-01.34, PJ-01.35, PJ-01.36, PJ-01.37, PJ-01.38, PJ-01.30, PJ-01.31, PJ-01.32
  - Rows that bear on it
    - In [projects-add-2.md](projects-add-2.md): PM-05, PM-01, LP-20, PM-04
    - In [diffs-rewind-toolbar-6.md](diffs-rewind-toolbar-6.md): FS-D1
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): PM-06
    - In [projects-add-3.md](projects-add-3.md): PM-07, PM-39, SP-TH-79, SP-PR-206, RD-302, RD-539, RD-705, RD-1407, RD-1408, RD-1411, RD-1412, RD-1413, RD-1414, AS-3702, AS-3703, AS-3704, AS-7304, SP-TH-8, RD-733, RD-734, RD-853, RD-150, RD-303, RD-304, RD-307, RD-308, RD-405, RD-559, RD-1523, RD-1634, RD-1756, RD-1758, RD-1759, RD-1409
    - In [issues-4.md](issues-4.md): PM-35
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [git-workspace-worktrees-10.md](git-workspace-worktrees-10.md): RD-409
    - In [issues-5.md](issues-5.md): RD-1410
    - In [deletion-desktop.md](deletion-desktop.md): MA-305
    - In [out-of-scope-groups-3.md](out-of-scope-groups-3.md): RD-1005
    - In [git-workspace-worktrees-11.md](git-workspace-worktrees-11.md): RD-332
    - In [process-rules-3.md](process-rules-3.md): MA-308
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A new Project

A person starts work that has no folder yet.

<!-- decisions:features PJ-02 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-02** (feature, In, chat only, proof: scenario) New Project: `git init`, README, first commit · Reason: Hosts: GitHub only · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The app makes a Git repository with a README and a first commit. A private GitHub repository is optional.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/hooks/useNewProject.ts`
    - `.repos/t3code/apps/web/src/components/CommandPalette.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPaletteAddProject.tsx`
    - `.repos/t3code/packages/client-runtime/src/operations/projects.ts`
    - `.repos/t3code/apps/server/src/project/ManagedProjectFolders.ts`
    - `.repos/t3code/apps/server/src/sourceControl/SourceControlRepositoryService.ts`
  - Acceptance lines
    - In [projects-add-3.md](projects-add-3.md): PJ-02.17, PJ-02.18
    - In [projects-add-4.md](projects-add-4.md): PJ-02.19, PJ-02.20, PJ-02.1, PJ-02.2, PJ-02.3, PJ-02.4, PJ-02.5, PJ-02.6, PJ-02.7, PJ-02.8, PJ-02.9, PJ-02.10, PJ-02.11, PJ-02.12, PJ-02.13, PJ-02.14, PJ-02.15, PJ-02.16
  - Rows that bear on it
    - In [projects-add-4.md](projects-add-4.md): PM-08, FS-A3, MA-Q6, SP-SC-22, SP-SC-86, SP-Q302
    - In [projects-add-2.md](projects-add-2.md): PM-05
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): PM-06
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): GC-70
    - In [verification-proof-13.md](verification-proof-13.md): AS-2349
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Clone a Project

A person gets the code of a repository and writes the first message at the same time.

<!-- decisions:features PJ-03 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-03** (feature, In, chat only, proof: scenario) Clone a Project · Reason: Hosts: GitHub only, or a URL · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: The person selects a host or pastes a URL. The clone runs in the background while the person writes the first prompt. Changed: `ProjectCloneStartInput` has a new `subdirectory` field. I did not find a control for it.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/CommandPalette.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPalette.logic.ts`
    - `.repos/t3code/apps/web/src/components/CommandPaletteAddProject.tsx`
    - `.repos/t3code/packages/client-runtime/src/operations/projects.ts`
    - `.repos/t3code/packages/shared/src/cloneUrl.ts`
    - `.repos/t3code/apps/web/src/components/chat/useProjectCloneBanner.tsx`
    - `.repos/t3code/apps/web/src/components/ProjectCloneToastCoordinator.tsx`
    - `.repos/t3code/apps/web/src/hooks/useRemoveClonedProject.ts`
    - `.repos/t3code/apps/server/src/project/ProjectCloneTracker.ts`
    - `.repos/t3code/apps/server/src/project/gitCloneProgress.ts`
    - `.repos/t3code/apps/server/src/sourceControl/SourceControlRepositoryService.ts`
    - `.repos/t3code/packages/client-runtime/src/state/projectRemoval.ts`
    - `.repos/t3code/packages/client-runtime/src/contractLabels.ts`
  - Acceptance lines
    - In [projects-add-4.md](projects-add-4.md): PJ-03.31, PJ-03.32, PJ-03.33, PJ-03.34, PJ-03.35, PJ-03.36, PJ-03.37, PJ-03.38, PJ-03.39, PJ-03.40, PJ-03.41, PJ-03.42, PJ-03.1
    - In [projects-add-5.md](projects-add-5.md): PJ-03.2, PJ-03.3, PJ-03.4, PJ-03.5, PJ-03.6, PJ-03.7, PJ-03.8, PJ-03.9, PJ-03.10, PJ-03.11, PJ-03.12, PJ-03.13, PJ-03.14, PJ-03.15, PJ-03.16, PJ-03.17, PJ-03.18, PJ-03.19, PJ-03.20, PJ-03.21, PJ-03.22, PJ-03.23, PJ-03.24, PJ-03.25, PJ-03.26, PJ-03.27, PJ-03.28, PJ-03.29, PJ-03.30
  - Rows that bear on it
    - In [projects-add-4.md](projects-add-4.md): PM-08, FS-A3, MA-Q6, SP-SC-22, SP-SC-86, SP-Q302
    - In [projects-add-2.md](projects-add-2.md): PM-05
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): PM-06
    - In [projects-add-3.md](projects-add-3.md): SP-TH-79, AS-7304
    - In [projects-add-5.md](projects-add-5.md): SP-TH-80, SP-TH-10, PM-12, SP-PR-241
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): GC-70
    - In [issues-4.md](issues-4.md): PM-35
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [verification-proof-13.md](verification-proof-13.md): AS-2348, AS-2349
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Publish a Repository

A person puts a Repository that is only on the disk on GitHub.

<!-- decisions:features PJ-04 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-04** (feature, In, chat only, proof: scenario) Publish a local Repository to a host · Reason: Hosts: GitHub only · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: For a local repository with no remote, the app makes the remote and pushes.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/source-control.md`
    - `.repos/t3code/apps/web/src/components/GitActionsControl.tsx`
    - `.repos/t3code/apps/web/src/components/GitActionsControl.logic.ts`
    - `.repos/t3code/apps/web/src/state/sourceControlActions.ts`
    - `.repos/t3code/apps/server/src/sourceControl/SourceControlRepositoryService.ts`
  - Acceptance lines
    - In [projects-add-5.md](projects-add-5.md): PJ-04.22, PJ-04.23, PJ-04.24, PJ-04.1, PJ-04.2, PJ-04.3, PJ-04.4
    - In [projects-add-6.md](projects-add-6.md): PJ-04.5, PJ-04.6, PJ-04.7, PJ-04.8, PJ-04.9, PJ-04.10, PJ-04.11, PJ-04.12, PJ-04.13, PJ-04.14, PJ-04.15, PJ-04.16, PJ-04.17, PJ-04.18, PJ-04.19, PJ-04.20, PJ-04.21
  - Rows that bear on it
    - In [projects-add-4.md](projects-add-4.md): PM-08, FS-A3, SP-SC-22, SP-SC-86, SP-Q302
    - In [diffs-files-4.md](diffs-files-4.md): FS-A2
    - In [git-branches-commit-11.md](git-branches-commit-11.md): GC-60
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): GC-70, PM-24, MA-905
    - In [projects-add-6.md](projects-add-6.md): AS-3701
    - In [verification-proof-13.md](verification-proof-13.md): AS-2349
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## A Project with many Repositories

A Project can cover more than one Repository. The section "Repositories" of the page Projects shows
them.

<!-- decisions:features PJ-05 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-05** (feature, In, chat only, proof: scenario) A Project with many Repositories · Reason: ADR to write · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: One project covers more than one Git repository. The person adds folders or ignores a repository.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/multi-repo-projects.md`
    - `.repos/t3code/apps/web/src/components/settings/ProjectRepositoriesSettings.tsx`
    - `.repos/t3code/packages/client-runtime/src/state/projectTrackedFolders.ts`
    - `.repos/t3code/packages/client-runtime/src/state/filesystem.ts`
    - `.repos/t3code/apps/server/src/workspace/WorkspaceFolders.ts`
    - `.repos/t3code/apps/server/src/project/ProjectService.ts`
    - `.repos/t3code/apps/server/src/workspace/TaskFolders.ts`
    - `.repos/t3code/apps/web/src/components/settings/trackedFolders.logic.ts`
  - Acceptance lines
    - In [projects-add-6.md](projects-add-6.md): PJ-05.69, PJ-05.70, PJ-05.71, PJ-05.72, PJ-05.73, PJ-05.1, PJ-05.2, PJ-05.3, PJ-05.4, PJ-05.5, PJ-05.6, PJ-05.7, PJ-05.8, PJ-05.9, PJ-05.10, PJ-05.11, PJ-05.12, PJ-05.13, PJ-05.14, PJ-05.15, PJ-05.16, PJ-05.17, PJ-05.18, PJ-05.19, PJ-05.20, PJ-05.21, PJ-05.22, PJ-05.23, PJ-05.24, PJ-05.25, PJ-05.26, PJ-05.27, PJ-05.28
    - In [projects-add-7.md](projects-add-7.md): PJ-05.29, PJ-05.30, PJ-05.31, PJ-05.32, PJ-05.33, PJ-05.34, PJ-05.35, PJ-05.36, PJ-05.37, PJ-05.38, PJ-05.39, PJ-05.40, PJ-05.41, PJ-05.42, PJ-05.43, PJ-05.44, PJ-05.45, PJ-05.46, PJ-05.47, PJ-05.48, PJ-05.49, PJ-05.50, PJ-05.51, PJ-05.52, PJ-05.53, PJ-05.54, PJ-05.55, PJ-05.56, PJ-05.57, PJ-05.58, PJ-05.59, PJ-05.60, PJ-05.61, PJ-05.62, PJ-05.63, PJ-05.64, PJ-05.65, PJ-05.66, PJ-05.67, PJ-05.68
  - Rows that bear on it
    - In [issues-2.md](issues-2.md): FS-A6
    - In [diffs-rewind-toolbar-6.md](diffs-rewind-toolbar-6.md): FS-D1
    - In [projects-add-7.md](projects-add-7.md): SP-PR-2, SP-PR-120, SP-PR-121, SP-PR-122, SP-PR-123, SP-PR-124, SP-PR-125, SP-PR-126, SP-PR-131, SP-PR-132
    - In [projects-add-8.md](projects-add-8.md): SP-PR-134, SP-PR-136, SP-PR-137, SP-PR-138, SP-PR-139, SP-PR-140, SP-PR-141, SP-PR-142, SP-PR-143, SP-PR-144, SP-PR-146, SP-PR-147, SP-PR-149, SP-PR-150, PM-03, PM-09, PM-A4, SF-01, SP-PR-6, SP-PR-127, SP-PR-128, SP-PR-129, SP-PR-130, SP-PR-133, SP-PR-145, SP-PR-148, SP-PR-214, SP-PR-215, SP-PR-216, SP-PR-231, SP-PR-232, SP-PR-233
    - In [git-branches-commit-7.md](git-branches-commit-7.md): PM-17, PM-18, PM-31, PM-02, PM-19, PF-08, SP-PR-217, SP-PR-272
    - In [diffs-files-4.md](diffs-files-4.md): PM-20
    - In [projects-add-3.md](projects-add-3.md): PM-07, RD-1409, AS-7304
    - In [composer-input-mentions-5.md](composer-input-mentions-5.md): PM-24
    - In [git-branches-commit-4.md](git-branches-commit-4.md): SP-PR-7, SP-PR-229, SP-PR-251
    - In [projects-add-9.md](projects-add-9.md): SP-PR-237, SP-PR-255, SP-PR-260, SP-PR-261, SP-PR-271, SP-PR-273, SP-PR-274, SP-PR-275, SP-Q224, SP-Q225, SP-Q226, SP-Q227, SP-Q236, SP-FR-119, LO-34, AS-101, AS-3706, AS-3711, AS-3716, SP-PR-225, RD-2115, AS-3812, AS-3717, SP-PR-135
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-PR-250, SP-PR-277, SP-D19
    - In [git-branches-commit-5.md](git-branches-commit-5.md): SP-PR-258, SP-PR-267, SP-PR-278
    - In [composer-input-mentions-2.md](composer-input-mentions-2.md): SP-FR-109
    - In [mcp-project-skills-4.md](mcp-project-skills-4.md): SP-FR-111, SP-FR-172
    - In [diffs-files-6.md](diffs-files-6.md): SP-FR-116, SP-FR-117, SP-FR-132
    - In [harness-setup-accounts-18.md](harness-setup-accounts-18.md): SP-FR-266, SP-FR-193
    - In [issues-4.md](issues-4.md): PM-35
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [diffs-files-7.md](diffs-files-7.md): SP-FR-146
    - In [mcp-settings-agent-8.md](mcp-settings-agent-8.md): SET-10
    - In [deletion-desktop.md](deletion-desktop.md): MA-328
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## Pin and archive

A person with many Projects keeps the important ones first, and hides those that are done.

<!-- decisions:features PJ-06 -->
<!-- `pnpm decisions print` writes this part from the rows. Do not edit it. -->
<!-- prettier-ignore-start -->
- **PJ-06** (feature, In, chat only, proof: scenario) Pin and archive Projects · Sources: [1](https://github.com/audio-dog/cogwork/blob/research/feature-inventory/docs/research/feature-decisions-conversation.md)
  - In t3code: Pinned projects sort first. Archived projects leave the pickers.
  - Files of t3code to read before the build
    - `.repos/t3code/docs/user/project-settings.md`
    - `.repos/t3code/apps/web/src/components/ProjectPinButton.tsx`
    - `.repos/t3code/apps/web/src/hooks/useProjectGroupUpdate.ts`
    - `.repos/t3code/apps/web/src/sidebarProjectGrouping.ts`
    - `.repos/t3code/packages/client-runtime/src/state/projectGrouping.ts`
    - `.repos/t3code/apps/web/src/components/settings/ProjectSettingsPanel.tsx`
    - `.repos/t3code/apps/web/src/components/settings/SettingsScopeSentence.tsx`
    - `.repos/t3code/apps/web/src/components/sidebar/SidebarProjectScopeMenu.tsx`
    - `.repos/t3code/apps/web/src/components/CommandPalette.tsx`
  - Acceptance lines
    - In [projects-add-9.md](projects-add-9.md): PJ-06.21, PJ-06.22, PJ-06.23, PJ-06.24, PJ-06.1
    - In [projects-add-10.md](projects-add-10.md): PJ-06.2, PJ-06.3, PJ-06.4, PJ-06.5, PJ-06.6, PJ-06.7, PJ-06.8, PJ-06.9, PJ-06.10, PJ-06.11, PJ-06.12, PJ-06.13, PJ-06.14, PJ-06.15, PJ-06.16, PJ-06.17, PJ-06.18, PJ-06.19, PJ-06.20
  - Rows that bear on it
    - In [projects-add-10.md](projects-add-10.md): SP-PR-17, SP-PR-18, SP-PR-19, SP-PR-20, SP-AR-35, LP-25, LP-26, SP-PR-199, SP-PR-201, SP-PR-246, SP-PR-248, SP-FR-257, LP-117, LO-53, SP-PR-5, AS-3807, AS-3216, AS-3718
    - In [git-branches-commit-4.md](git-branches-commit-4.md): SP-PR-7
    - In [composer-input-mentions-4.md](composer-input-mentions-4.md): SP-PR-200
    - In [git-workspace-worktrees-3.md](git-workspace-worktrees-3.md): SP-PR-250
    - In [projects-add-9.md](projects-add-9.md): SP-PR-273, LO-34
    - In [issues-4.md](issues-4.md): PM-35
    - In [git-branches-commit-8.md](git-branches-commit-8.md): FS-R2
    - In [projects-add-3.md](projects-add-3.md): AS-3702, AS-7304
<!-- prettier-ignore-end -->
<!-- decisions:end -->

## The next sections

The sections that come after this point are in these files:

- [projects-add-23.md](projects-add-23.md)
- [projects-add-24.md](projects-add-24.md)
