// PROTOTYPE — throwaway (#1739).
import type { SettingDefinition, SettingOption } from "./settings-prototype-definitions";
import type { SettingsSectionLayout } from "./settings-prototype-pages";

export const colorSchemeTargetId = "appearance-color-scheme";
export const themesTargetId = "appearance-themes";
export const threadDetailsTargetId = "thread-details-items";
export const sidebarRowLayoutTargetId = "sidebar-row-layout";

export const appearanceSections: ReadonlyArray<SettingsSectionLayout> = [
  {
    id: "colors-themes",
    title: "Colors & themes",
    customTargets: [
      { id: colorSchemeTargetId, title: "Color scheme", searchTerms: "appearance light dark system mode" },
      { id: themesTargetId, title: "Themes", searchTerms: "appearance colors palette custom import" },
    ],
  },
  {
    id: "appearance-interface",
    title: "Interface",
    customTargets: [
      {
        id: threadDetailsTargetId,
        title: "Thread details",
        searchTerms:
          "customize show hide panel card worktree editor scripts branch pull request git changes servers automations lineage usage limits 5 hour weekly quota tokens context window",
      },
      {
        id: sidebarRowLayoutTargetId,
        title: "Sidebar thread rows",
        searchTerms:
          "customize layout sidebar thread row card line branch worktree project pull request issues terminals agents hide move",
      },
    ],
  },
  { id: "typography", title: "Typography" },
];

const machineOnly = { projectCanOverride: false, page: "appearance" } as const;
const interfaceRow = { ...machineOnly, section: "appearance-interface" } as const;
const typographyRow = { ...machineOnly, section: "typography" } as const;

const fontSizes = (minimum: number, maximum: number): ReadonlyArray<SettingOption> =>
  Array.from({ length: maximum - minimum + 1 }, (_, index) => ({
    value: String(minimum + index),
    label: `${minimum + index} px`,
  }));

const fontSizeControl = (minimum: number, maximum: number) =>
  ({
    kind: "select",
    triggerClassName: "w-22 min-w-0! shrink-0",
    options: fontSizes(minimum, maximum),
  }) as const;

export const defaultSansFamily = "SF Pro";
export const defaultCodeFamily = "SF Mono";

export const installedFonts: ReadonlyArray<{ readonly family: string; readonly monospace: boolean }> = [
  { family: "Avenir Next", monospace: false },
  { family: "Berkeley Mono", monospace: true },
  { family: "Fira Code", monospace: true },
  { family: "Geist", monospace: false },
  { family: "Geist Mono", monospace: true },
  { family: "Helvetica Neue", monospace: false },
  { family: "IBM Plex Mono", monospace: true },
  { family: "IBM Plex Sans", monospace: false },
  { family: "Inter", monospace: false },
  { family: "JetBrains Mono", monospace: true },
  { family: "Menlo", monospace: true },
  { family: "Monaco", monospace: true },
  { family: "New York", monospace: false },
  { family: "SF Mono", monospace: true },
  { family: "SF Pro", monospace: false },
];

export const appearanceDefinitions: ReadonlyArray<SettingDefinition> = [
  {
    ...interfaceRow,
    key: "interface.contrast",
    title: "Contrast",
    description: "Adjust the contrast of colors and borders across the interface.",
    control: { kind: "number", unit: "%", minimum: 50, maximum: 200, valueWhenTurnedOn: 100 },
    default: 100,
    searchTerms: "colors borders interface",
  },
  {
    ...interfaceRow,
    key: "interface.glassOpacity",
    title: "Glass opacity",
    description: "Higher values make menus, dialogs, and the composer more solid.",
    control: { kind: "number", unit: "%", minimum: 40, maximum: 100, valueWhenTurnedOn: 80 },
    default: 80,
    searchTerms: "transparent transparency solid menus dialogs composer",
  },
  {
    ...interfaceRow,
    key: "interface.chatWidth",
    title: "Chat width",
    description: "Set how wide messages and the composer can grow on large screens.",
    control: {
      kind: "select",
      options: [
        { value: "comfortable", label: "Comfortable" },
        { value: "wide", label: "Wide" },
        { value: "full", label: "Full" },
      ],
    },
    default: "comfortable",
    searchTerms: "wide full width column layout messages composer monitor",
  },
  {
    ...interfaceRow,
    key: "interface.htmlPreviewWidth",
    title: "HTML preview width",
    description: "Let HTML previews in a chat grow wider than its messages, which stay centered.",
    control: {
      kind: "select",
      options: [
        { value: "chat", label: "Match chat" },
        { value: "wide", label: "Wide" },
        { value: "full", label: "Full" },
      ],
    },
    default: "chat",
    searchTerms: "wide full width inline page render chart dashboard artifact centered",
  },
  {
    ...interfaceRow,
    key: "interface.effortDisplay",
    title: "Effort display",
    description: "Show reasoning effort in the composer as its name, such as High, or as bars.",
    control: {
      kind: "select",
      options: [
        { value: "label", label: "Word" },
        { value: "bars", label: "Bars" },
      ],
    },
    default: "label",
    searchTerms: "reasoning effort thinking bars graph word label level composer",
  },
  {
    ...interfaceRow,
    key: "interface.mathRendering",
    title: "Render math",
    description:
      "Typeset LaTeX math, such as $x^2$ or \\[x^2\\], in messages and Markdown previews. The composer keeps TeX source editable.",
    control: { kind: "switch" },
    default: false,
    searchTerms: "latex tex katex equations formulas markdown",
  },
  {
    ...interfaceRow,
    key: "interface.panelAnimationDurationMs",
    title: "Panel animations",
    ariaLabel: "Panel animation duration",
    description: "Set how fast panels open and close.",
    control: { kind: "number", unit: "ms", minimum: 0, maximum: 400, valueWhenTurnedOn: 0 },
    default: 0,
  },
  {
    ...interfaceRow,
    key: "interface.persistComposerContext",
    title: "Composer context",
    ariaLabel: "Keep composer context visible in active threads",
    description: "Keep branch and worktree controls below the composer after a thread starts.",
    control: { kind: "switch" },
    default: false,
  },
  {
    ...typographyRow,
    key: "typography.interfaceFamily",
    title: "Interface font",
    description: "Everything outside code blocks and the terminal.",
    control: { kind: "text", placeholder: defaultSansFamily },
    default: "",
    searchTerms: "typography family size system sans",
  },
  {
    ...typographyRow,
    key: "typography.interfaceSize",
    title: "Interface font size",
    description: "",
    control: fontSizeControl(12, 20),
    default: "16",
    searchTargetId: "setting-typography.interfaceFamily",
  },
  {
    ...typographyRow,
    key: "typography.promptFamily",
    title: "Prompt font",
    description: "Only the box you write prompts in. Mono works well here.",
    control: { kind: "text", placeholder: defaultSansFamily },
    default: "",
    searchTerms: "typography family size composer input",
  },
  {
    ...typographyRow,
    key: "typography.promptSize",
    title: "Prompt font size",
    description: "",
    control: fontSizeControl(12, 20),
    default: "14",
    searchTargetId: "setting-typography.promptFamily",
  },
  {
    ...typographyRow,
    key: "typography.codeFamily",
    title: "Code font",
    description: "Code blocks, diffs, and file previews.",
    control: { kind: "text", placeholder: defaultCodeFamily },
    default: "",
    searchTerms: "typography family size monospace font code blocks diffs file previews",
  },
  {
    ...typographyRow,
    key: "typography.codeSize",
    title: "Code font size",
    description: "",
    control: fontSizeControl(10, 18),
    default: "13",
    searchTargetId: "setting-typography.codeFamily",
  },
  {
    ...typographyRow,
    key: "typography.terminalFamily",
    title: "Terminal font",
    description: "Terminal output, independent from code blocks and diffs.",
    control: { kind: "text", placeholder: defaultCodeFamily },
    default: "",
    searchTerms: "typography family size monospace output",
  },
  {
    ...typographyRow,
    key: "typography.terminalSize",
    title: "Terminal font size",
    description: "",
    control: fontSizeControl(8, 20),
    default: "12",
    searchTargetId: "setting-typography.terminalFamily",
  },
  {
    ...typographyRow,
    key: "typography.wordWrap",
    title: "Word wrap",
    ariaLabel: "Wrap code, diffs, and file previews by default",
    description: "Wrap long lines in code blocks, diffs, and file previews by default.",
    control: { kind: "switch" },
    default: true,
    searchTerms: "long lines code blocks diffs file previews",
  },
  {
    ...typographyRow,
    key: "typography.separateFonts",
    title: "Separate fonts",
    description: "Set the code and terminal fonts separately instead of one monospace font.",
    control: { kind: "switch" },
    default: false,
    searchTerms: "typography advanced code terminal font family size individually",
  },
  {
    ...typographyRow,
    key: "typography.fontSmoothing",
    title: "Font smoothing",
    description: "Use thinner grayscale text smoothing instead of the macOS default.",
    control: { kind: "switch" },
    default: true,
    searchTerms: "typography text grayscale anti aliasing macos thin",
  },
];
