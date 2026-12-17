import * as Schema from "effect/Schema";

import { makeSettingRegistry, setting, settingFamily } from "./setting-definition";

/** The key names are working names. The table of the build fixes them. */

const commandLimit = 4096;
const actionLimit = 50;

export const ProjectAction = Schema.Struct({
  name: Schema.NonEmptyString,
  command: Schema.NonEmptyString.check(Schema.isMaxLength(commandLimit)),
  runOnWorktreeCreate: Schema.optionalKey(Schema.Boolean),
  previewUrl: Schema.optionalKey(Schema.String),
});
export type ProjectAction = typeof ProjectAction.Type;

const WorktreeCommand = Schema.NullOr(Schema.NonEmptyString.check(Schema.isMaxLength(commandLimit)));

export const chatSendShortcut = setting({
  key: "chat.sendShortcut",
  schema: Schema.Literals(["enter", "mod+enter"]),
  default: "enter",
  scopes: ["SettingsProfile"],
  title: "Send shortcut",
  description: "The key that sends a message.",
});

export const appearanceTheme = setting({
  key: "appearance.theme",
  schema: Schema.Literals(["system", "light", "dark"]),
  default: "system",
  scopes: ["SettingsProfile"],
  title: "Theme",
  description: "The colors of the app window.",
});

export const notificationsTurnSettled = setting({
  key: "notifications.turnSettled",
  schema: Schema.Boolean,
  default: true,
  scopes: ["SettingsProfile"],
  title: "Notify when a turn settles",
  description: "Show a notification when the agent stops and the window does not have the focus.",
});

export const runsConversationRetentionDays = setting({
  key: "runs.conversationRetentionDays",
  schema: Schema.Union([Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)), Schema.Literal("never")]),
  default: 30,
  scopes: ["SettingsProfile"],
  title: "Keep the conversation of a Run",
  description:
    'The number of days after the end of a Run that Cogwork keeps the conversation of its thread, or "never" to keep it.',
});

export const gitBinaryPath = setting({
  key: "git.binaryPath",
  schema: Schema.NullOr(Schema.NonEmptyString),
  default: null,
  scopes: ["RuntimeHost"],
  title: "Path of git",
  description:
    "The path of the git program on this machine. Cogwork finds git on the PATH when this is null.",
  fileOnly: true,
});

export const permissionsDefaultMode = setting({
  key: "permissions.defaultMode",
  schema: Schema.Literals(["ask", "auto-accept-edits", "full-access"]),
  default: "ask",
  scopes: ["SettingsProfile", "PrivateProjectOverlay"],
  title: "Default Permission mode",
  description: "The Permission mode of a new thread.",
  toolCanChange: false,
});

export const worktreeDefaultMode = setting({
  key: "worktree.defaultMode",
  schema: Schema.Literals(["local", "worktree"]),
  default: "local",
  scopes: ["SettingsProfile", "ProjectInput", "PrivateProjectOverlay"],
  title: "Where a new thread works",
  description: "A new thread works in the Project folder, or in a new worktree folder.",
});

export const worktreeSubmodules = setting({
  key: "worktree.submodules",
  schema: Schema.Literals(["recursive", "top-level", "none"]),
  default: "recursive",
  scopes: ["SettingsProfile", "ProjectInput", "PrivateProjectOverlay"],
  title: "Submodules in a worktree folder",
  description: "The submodules that Cogwork checks out in a new worktree folder.",
});

export const projectActions = setting({
  key: "project.actions",
  schema: Schema.Array(ProjectAction).check(Schema.isMaxLength(actionLimit)),
  default: [],
  scopes: ["SettingsProfile", "ProjectInput", "PrivateProjectOverlay"],
  title: "Project actions",
  description:
    "The named shell commands of a Project. In the Project file, this is the list that the file offers.",
  projectFileValue: "offer-to-import",
});

export const worktreeLayoutCreate = setting({
  key: "worktree.layout.create",
  schema: WorktreeCommand,
  default: null,
  scopes: ["ProjectInput"],
  title: "Command that makes a worktree folder",
  description: "A shell command that makes a worktree folder in place of the layout of Cogwork.",
  projectFileValue: "offer-to-turn-on",
});

export const worktreeLayoutRemove = setting({
  key: "worktree.layout.remove",
  schema: WorktreeCommand,
  default: null,
  scopes: ["ProjectInput"],
  title: "Command that removes a worktree folder",
  description: "A shell command that removes a worktree folder in place of the layout of Cogwork.",
  projectFileValue: "offer-to-turn-on",
});

export const mcpServerEnabled = settingFamily({
  family: "mcp",
  field: "enabled",
  identityTitle: "the name of the MCP server",
  schema: Schema.Boolean,
  default: true,
  scopes: ["SettingsProfile", "PrivateProjectOverlay"],
  title: (server) => `Use the MCP server ${server}`,
  description: "A thread gets the tools of this MCP server.",
});

export const repositoryIgnored = settingFamily({
  family: "repository",
  field: "ignored",
  identityTitle: "the path of the Repository, relative to the Project folder",
  schema: Schema.Boolean,
  default: false,
  scopes: ["ProjectInput", "PrivateProjectOverlay"],
  title: (path) => `Ignore the Repository ${path}`,
  description: "Cogwork does not show this Repository in the Project.",
});

export const prototypeRegistry = makeSettingRegistry(
  [
    chatSendShortcut,
    appearanceTheme,
    notificationsTurnSettled,
    runsConversationRetentionDays,
    gitBinaryPath,
    permissionsDefaultMode,
    worktreeDefaultMode,
    worktreeSubmodules,
    projectActions,
    worktreeLayoutCreate,
    worktreeLayoutRemove,
  ],
  [mcpServerEnabled, repositoryIgnored],
);
