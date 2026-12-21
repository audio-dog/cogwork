// PROTOTYPE — throwaway (#1739).
import type { SettingDefinition } from "./settings-prototype-definitions";
import type { SettingsSectionLayout } from "./settings-prototype-pages";

export const modifierLabel = navigator.platform.startsWith("Mac") ? "⌘" : "Ctrl";

export const chatSections: ReadonlyArray<SettingsSectionLayout> = [
  { id: "composer", title: "Composer" },
  { id: "follow-ups", title: "Follow-ups" },
  { id: "side-threads", title: "Subagents and side chats" },
  { id: "activity", title: "Activity" },
];

const machineOnly = { projectCanOverride: false, page: "chat" } as const;

const followUpLead = "Queue follow-ups while the agent runs or steer the current run.";

const followUpDescriptionForEnter = `${followUpLead} Press ${modifierLabel} + Enter to do the opposite for one message.`;

export const followUpDescriptionBySendShortcut = new Map([
  ["enter", followUpDescriptionForEnter],
  [
    "mod-enter-multiline",
    `${followUpLead} Press ${modifierLabel} + Enter for single-line prompts or ${modifierLabel} + Shift + Enter for multiline prompts to do the opposite for one message.`,
  ],
  ["mod-enter", `${followUpLead} Press ${modifierLabel} + Shift + Enter to do the opposite for one message.`],
]);

const sideThreadLead = "Where a click opens a subagent or a side chat.";

export const chatDefinitions: ReadonlyArray<SettingDefinition> = [
  {
    ...machineOnly,
    key: "composer.richText",
    section: "composer",
    title: "Rich text composer",
    description: "Show formatted Markdown as you type.",
    control: { kind: "switch" },
    default: true,
    searchTerms: "composer rich text tiptap bold italic markdown styled wysiwyg",
  },
  {
    ...machineOnly,
    key: "composer.sendShortcut",
    section: "composer",
    title: "Send shortcut",
    description: "Choose when Enter sends a prompt or inserts a new line",
    control: {
      kind: "select",
      triggerClassName: "w-auto min-w-0 max-w-full",
      options: [
        { value: "enter", label: "Enter" },
        { value: "mod-enter-multiline", label: `${modifierLabel} + Enter for multiline prompts` },
        { value: "mod-enter", label: `${modifierLabel} + Enter always` },
      ],
    },
    default: "enter",
    searchTerms: "enter return command ctrl multiline prompt new line composer",
  },
  {
    ...machineOnly,
    key: "composer.showSkillsInSlashMenu",
    section: "composer",
    title: "Show skills in slash menu",
    description: "Also include skills in the / command menu. Skills always appear when you type $.",
    control: { kind: "switch" },
    default: true,
    searchTerms: "command menu dollar $ slash /",
  },
  {
    ...machineOnly,
    key: "followUps.behavior",
    section: "follow-ups",
    title: "Follow-up behavior",
    description: followUpDescriptionForEnter,
    control: {
      kind: "select",
      triggerClassName: "w-auto min-w-0",
      options: [
        { value: "queue", label: "Queue" },
        { value: "steer", label: "Steer" },
      ],
    },
    default: "steer",
    searchTerms: "queue steer running turn send default behavior composer",
  },
  {
    ...machineOnly,
    key: "sideThreads.openTarget",
    section: "side-threads",
    title: "Open subagents and side chats in",
    description: `${sideThreadLead} ${modifierLabel}-click or middle-click opens it in the main view instead.`,
    descriptionByValue: {
      main: `${sideThreadLead} ${modifierLabel}-click or middle-click opens it in the side panel instead.`,
    },
    control: {
      kind: "select",
      triggerClassName: "w-auto min-w-0",
      options: [
        { value: "panel", label: "Side panel" },
        { value: "main", label: "Main view" },
      ],
    },
    default: "panel",
    searchTerms: "subagent side chat click right panel side panel main view command ctrl middle click",
  },
  {
    ...machineOnly,
    key: "activity.toolCallVisibility",
    section: "activity",
    title: "Tool calls in chat",
    description:
      "Hide the commands, edits, and searches agents run. Hide successful keeps failures. Zen shows only final answers. Approvals, questions, and errors always show.",
    control: {
      kind: "select",
      triggerClassName: "w-full sm:w-40",
      options: [
        { value: "showAll", label: "Show all" },
        { value: "hideSuccessful", label: "Hide successful" },
        { value: "hideAll", label: "Hide all" },
        { value: "zen", label: "Zen" },
      ],
    },
    default: "showAll",
    searchTerms:
      "hide tool calls commands edits searches work log activity quiet chat zen final answers only",
  },
];
