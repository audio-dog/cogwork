// PROTOTYPE — throwaway (#1739).
import type { SettingDefinition } from "./settings-prototype-definitions";
import type { SettingsSectionLayout } from "./settings-prototype-pages";

export const navigationEntriesTargetId = "navigation-entries";

export const generalSections: ReadonlyArray<SettingsSectionLayout> = [
  { id: "notifications", title: "Notifications" },
  {
    id: "sidebar",
    title: "Sidebar",
    customTargets: [
      {
        id: navigationEntriesTargetId,
        title: "Navigation entries",
        searchTerms: "hide show sidebar tabs pull requests issues usage",
      },
    ],
  },
  { id: "confirmations", title: "Confirmations" },
  { id: "display", title: "Display" },
];

const machineOnly = { projectCanOverride: false, page: "general" } as const;

export const generalDefinitions: ReadonlyArray<SettingDefinition> = [
  {
    ...machineOnly,
    key: "notifications.threads",
    section: "notifications",
    title: "Thread notifications",
    description:
      "System alerts when a thread finishes, fails, or needs input or approval. Applies to this device while Cogwork is open.",
    control: {
      kind: "select",
      triggerClassName: "w-full sm:w-56",
      options: [
        { value: "off", label: "Off" },
        { value: "notifications", label: "Notifications only" },
        { value: "sound", label: "Sound only" },
        { value: "notifications-and-sound", label: "Notifications with sound" },
      ],
    },
    default: "off",
    searchTerms: "notification sound alert completion input approval desktop",
  },
  {
    ...machineOnly,
    key: "notifications.inApp",
    section: "notifications",
    title: "In-app notifications",
    description:
      "Show a toast when another thread finishes, fails, or needs input or approval while this app has focus.",
    control: { kind: "switch" },
    default: false,
    searchTerms: "notification toast popup completion input approval failure",
  },
  {
    ...machineOnly,
    key: "sidebar.projectOrder",
    section: "sidebar",
    title: "Project order",
    description: "Order of projects in the sidebar project picker and command palette.",
    control: {
      kind: "select",
      triggerClassName: "w-full sm:w-44",
      options: [
        { value: "updated_at", label: "Last user message" },
        { value: "created_at", label: "Created at" },
        { value: "manual", label: "Manual" },
      ],
    },
    default: "updated_at",
    searchTerms: "sort projects sidebar manual created recent",
  },
  {
    ...machineOnly,
    key: "sidebar.workingSection",
    section: "sidebar",
    title: "Working section",
    description:
      "Fold working and monitoring threads into a Working section. They return to the top of the inbox when they need you.",
    control: { kind: "switch" },
    default: true,
    searchTerms: "hide fold running monitoring threads inbox sidebar shelf",
  },
  {
    ...machineOnly,
    key: "confirmations.threadUnpin",
    section: "confirmations",
    title: "Unpin confirmation",
    ariaLabel: "Confirm thread unpinning",
    description: "Ask before unpinning a thread from the pinned section.",
    control: { kind: "switch" },
    default: false,
    searchTerms: "ask before thread pinned section",
  },
  {
    ...machineOnly,
    key: "confirmations.threadArchive",
    section: "confirmations",
    title: "Archive confirmation",
    ariaLabel: "Confirm thread archiving",
    description: "Require a second click on the inline archive action before a thread is archived.",
    control: { kind: "switch" },
    default: false,
    searchTerms: "ask before thread second click inline action",
  },
  {
    ...machineOnly,
    key: "confirmations.threadDelete",
    section: "confirmations",
    title: "Delete confirmation",
    ariaLabel: "Confirm thread deletion",
    description: "Ask before deleting a thread and its chat history.",
    control: { kind: "switch" },
    default: true,
    searchTerms: "ask before thread chat history",
  },
  {
    ...machineOnly,
    key: "confirmations.terminalClose",
    section: "confirmations",
    title: "Terminal close confirmation",
    ariaLabel: "Confirm terminal closing",
    description: "Ask before closing terminals and stopping their running processes.",
    control: { kind: "switch" },
    default: true,
    searchTerms: "ask before delete stop process shell console history",
  },
  {
    ...machineOnly,
    key: "confirmations.quit",
    section: "confirmations",
    title: "Quit shortcut",
    ariaLabel: "Quit shortcut behavior",
    description: "Hold mode also quits on two quick presses.",
    control: {
      kind: "select",
      triggerClassName: "w-full sm:w-40",
      options: [
        { value: "direct", label: "Direct" },
        { value: "hold", label: "Hold" },
        { value: "double-click", label: "Double press" },
      ],
    },
    default: "hold",
    searchTerms: "confirmation desktop app exit direct hold double click press twice",
  },
  {
    ...machineOnly,
    key: "display.usageLimitsShowUsed",
    section: "display",
    title: "Show usage consumed",
    description: "Fill usage limit bars from 0% to 100% used instead of draining the remaining allowance.",
    control: { kind: "switch" },
    default: false,
    searchTerms: "usage limits bars direction used remaining quota percent",
  },
  {
    ...machineOnly,
    key: "display.language",
    section: "display",
    title: "Language",
    description: "System default follows your browser or OS language.",
    control: {
      kind: "select",
      triggerClassName: "w-full sm:w-40",
      options: [
        { value: "system", label: "System default" },
        { value: "en", label: "English" },
        { value: "de", label: "Deutsch" },
        { value: "es", label: "Español" },
        { value: "fr", label: "Français" },
        { value: "ja", label: "日本語" },
      ],
    },
    default: "system",
    searchTerms: "locale translation english deutsch german español spanish français french japanese 日本語",
  },
  {
    ...machineOnly,
    key: "display.timestampFormat",
    section: "display",
    title: "Time format",
    ariaLabel: "Timestamp format",
    description: "System default follows your browser or OS clock preference.",
    control: {
      kind: "select",
      triggerClassName: "w-full sm:w-40",
      options: [
        { value: "locale", label: "System default" },
        { value: "12-hour", label: "12-hour" },
        { value: "24-hour", label: "24-hour" },
      ],
    },
    default: "locale",
    searchTerms: "timestamp clock locale system browser os 12 hour 24 hour",
  },
];
