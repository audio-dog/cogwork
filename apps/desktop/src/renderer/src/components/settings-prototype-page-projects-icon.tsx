// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@cogwork/ui/components/dialog";
import { Input } from "@cogwork/ui/components/input";
import { ToggleGroup, ToggleGroupItem } from "@cogwork/ui/components/toggle-group";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtom } from "@effect/atom-react";
import {
  RiBookOpenLine,
  RiBox3Line,
  RiBugLine,
  RiCloudLine,
  RiCodeSSlashLine,
  RiCompass3Line,
  RiDatabase2Line,
  RiFlaskLine,
  RiFolderLine,
  RiGlobalLine,
  RiHammerLine,
  RiHeartLine,
  RiImageLine,
  RiLeafLine,
  RiRocketLine,
  RiShieldLine,
  RiStarLine,
  RiTerminalBoxLine,
} from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { type ComponentType, useId, useRef } from "react";

import type { PrototypeProject } from "./settings-prototype-data";
import type { ProjectIcon } from "./settings-prototype-page-projects-state";

type IconComponent = ComponentType<{ className?: string }>;

const pickerIcons: ReadonlyArray<{ readonly name: string; readonly Icon: IconComponent }> = [
  { name: "folder", Icon: RiFolderLine },
  { name: "code", Icon: RiCodeSSlashLine },
  { name: "terminal", Icon: RiTerminalBoxLine },
  { name: "rocket", Icon: RiRocketLine },
  { name: "book-open", Icon: RiBookOpenLine },
  { name: "database", Icon: RiDatabase2Line },
  { name: "cloud", Icon: RiCloudLine },
  { name: "globe", Icon: RiGlobalLine },
  { name: "box", Icon: RiBox3Line },
  { name: "bug", Icon: RiBugLine },
  { name: "flask", Icon: RiFlaskLine },
  { name: "hammer", Icon: RiHammerLine },
  { name: "shield", Icon: RiShieldLine },
  { name: "star", Icon: RiStarLine },
  { name: "heart", Icon: RiHeartLine },
  { name: "leaf", Icon: RiLeafLine },
  { name: "compass", Icon: RiCompass3Line },
];

const iconColors: ReadonlyArray<{
  readonly value: string;
  readonly swatchClassName: string;
  readonly textClassName: string;
}> = [
  { value: "gray", swatchClassName: "bg-gray-500", textClassName: "text-gray-500" },
  { value: "red", swatchClassName: "bg-red-500", textClassName: "text-red-500" },
  { value: "orange", swatchClassName: "bg-orange-500", textClassName: "text-orange-500" },
  { value: "amber", swatchClassName: "bg-amber-500", textClassName: "text-amber-500" },
  { value: "yellow", swatchClassName: "bg-yellow-500", textClassName: "text-yellow-500" },
  { value: "lime", swatchClassName: "bg-lime-500", textClassName: "text-lime-500" },
  { value: "green", swatchClassName: "bg-green-500", textClassName: "text-green-500" },
  { value: "emerald", swatchClassName: "bg-emerald-500", textClassName: "text-emerald-500" },
  { value: "teal", swatchClassName: "bg-teal-500", textClassName: "text-teal-500" },
  { value: "cyan", swatchClassName: "bg-cyan-500", textClassName: "text-cyan-500" },
  { value: "sky", swatchClassName: "bg-sky-500", textClassName: "text-sky-500" },
  { value: "blue", swatchClassName: "bg-blue-500", textClassName: "text-blue-500" },
  { value: "indigo", swatchClassName: "bg-indigo-500", textClassName: "text-indigo-500" },
  { value: "violet", swatchClassName: "bg-violet-500", textClassName: "text-violet-500" },
  { value: "purple", swatchClassName: "bg-purple-500", textClassName: "text-purple-500" },
  { value: "fuchsia", swatchClassName: "bg-fuchsia-500", textClassName: "text-fuchsia-500" },
  { value: "pink", swatchClassName: "bg-pink-500", textClassName: "text-pink-500" },
  { value: "rose", swatchClassName: "bg-rose-500", textClassName: "text-rose-500" },
];

const projectEmojis = [
  "🚀",
  "📦",
  "🧪",
  "🔧",
  "📚",
  "🌐",
  "🎨",
  "⚡",
  "🐛",
  "🔒",
  "🧭",
  "💡",
  "🗂️",
  "🧱",
  "🌱",
  "⭐",
];

const imageFiles: ReadonlyArray<string> = [
  "apps/desktop/resources/icon.png",
  "apps/web/public/favicon.svg",
  "apps/web/public/apple-touch-icon.png",
  "docs/assets/logo.png",
  "docs/assets/logo-dark.png",
];

const textClassOf = (color: string) => iconColors.find((option) => option.value === color)?.textClassName;
const swatchClassOf = (color: string) => iconColors.find((option) => option.value === color)?.swatchClassName;

const monogramOf = (name: string) =>
  name
    .replaceAll(/[^\p{L}\p{N}]/gu, "")
    .slice(0, 2)
    .toUpperCase();

interface PreviewProps {
  readonly icon: ProjectIcon;
  readonly projectName: string;
}

const monogramClass = "flex size-full items-center justify-center rounded-md text-[0.625rem] font-semibold";

function PickedIcon({ name, color }: { name: string; color: string }) {
  const Icon = pickerIcons.find((entry) => entry.name === name)?.Icon ?? RiFolderLine;
  return <Icon className={cn("size-full", textClassOf(color))} />;
}

const iconPreviews: Readonly<Record<ProjectIcon["kind"], ComponentType<PreviewProps>>> = {
  automatic: ({ projectName }) => (
    <span className={cn(monogramClass, "bg-muted text-muted-foreground")}>{monogramOf(projectName)}</span>
  ),
  icon: ({ icon }) => (icon.kind === "icon" ? <PickedIcon name={icon.name} color={icon.color} /> : null),
  monogram: ({ icon }) =>
    icon.kind === "monogram" ? (
      <span className={cn(monogramClass, "text-white", swatchClassOf(icon.color))}>{icon.text}</span>
    ) : null,
  emoji: ({ icon }) =>
    icon.kind === "emoji" ? (
      <span className="flex size-full items-center justify-center text-base">{icon.emoji}</span>
    ) : null,
  file: () => <RiImageLine className="size-full text-muted-foreground" />,
};

export function ProjectIconPreview({
  icon,
  projectName,
  className,
}: {
  icon: ProjectIcon;
  projectName: string;
  className?: string;
}) {
  const Preview = iconPreviews[icon.kind];
  return (
    <span className={cn("inline-flex size-6 shrink-0", className)}>
      <Preview icon={icon} projectName={projectName} />
    </span>
  );
}

const iconDescriptions: Readonly<Record<ProjectIcon["kind"], (icon: ProjectIcon) => string>> = {
  automatic: () => "Automatic",
  icon: (icon) => (icon.kind === "icon" ? `${icon.name} · ${icon.color}` : ""),
  monogram: (icon) => (icon.kind === "monogram" ? `${icon.text} · ${icon.color}` : ""),
  emoji: (icon) => (icon.kind === "emoji" ? icon.emoji : ""),
  file: (icon) => (icon.kind === "file" ? icon.path : ""),
};

export const describeProjectIcon = (icon: ProjectIcon) => iconDescriptions[icon.kind](icon);

type IconMode = "icon" | "emoji" | "monogram";

const iconModes: ReadonlyArray<{ readonly value: IconMode; readonly label: string }> = [
  { value: "icon", label: "Icons" },
  { value: "emoji", label: "Emoji" },
  { value: "monogram", label: "Monogram" },
];

const isValidMonogram = (text: string) => /^[\p{L}\p{N}]{1,2}$/u.test(text);

const pressableClass =
  "flex aspect-square items-center justify-center rounded-md border border-transparent outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

function ColorPicker({ color, onChange }: { color: string; onChange: (color: string) => void }) {
  return (
    <div>
      <div className="mb-2 text-xs font-medium text-muted-foreground">Color</div>
      <fieldset className="flex min-w-0 flex-wrap gap-1.5" aria-label="Icon color">
        {iconColors.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-label={option.value}
            aria-pressed={color === option.value}
            className={cn(
              "flex size-6 items-center justify-center rounded-full border border-transparent outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
              color === option.value && "border-foreground/64",
            )}
            onClick={() => onChange(option.value)}
          >
            <span className={cn("size-4 rounded-full", option.swatchClassName)} />
          </button>
        ))}
      </fieldset>
    </div>
  );
}

const pickedModeAtom = Atom.family((_instance: string) => Atom.make<IconMode | undefined>(undefined));
const pickedColorAtom = Atom.family((_instance: string) => Atom.make<string | undefined>(undefined));
const pickedIconNameAtom = Atom.family((_instance: string) => Atom.make<string | undefined>(undefined));
const iconQueryAtom = Atom.family((_instance: string) => Atom.make(""));
const pickedEmojiAtom = Atom.family((_instance: string) => Atom.make<string | undefined>(undefined));
const customEmojiAtom = Atom.family((_instance: string) => Atom.make(""));
const typedLettersAtom = Atom.family((_instance: string) => Atom.make<string | undefined>(undefined));
const imageFileQueryAtom = Atom.family((_instance: string) => Atom.make(""));

export function ProjectIconPickerDialog({
  project,
  current,
  onSelect,
  onClose,
}: {
  project: PrototypeProject;
  current: ProjectIcon;
  onSelect: (icon: ProjectIcon) => void;
  onClose: () => void;
}) {
  const instance = useId();
  const [pickedMode, setMode] = useAtom(pickedModeAtom(instance));
  const mode = pickedMode ?? iconModes.find((candidate) => candidate.value === current.kind)?.value ?? "icon";
  const [pickedColor, setColor] = useAtom(pickedColorAtom(instance));
  const color = pickedColor ?? ("color" in current ? current.color : "blue");
  const [pickedIconName, setIconName] = useAtom(pickedIconNameAtom(instance));
  const iconName = pickedIconName ?? (current.kind === "icon" ? current.name : "folder");
  const [query, setQuery] = useAtom(iconQueryAtom(instance));
  const [pickedEmoji, setEmoji] = useAtom(pickedEmojiAtom(instance));
  const emoji = pickedEmoji ?? (current.kind === "emoji" ? current.emoji : projectEmojis[0]);
  const [customEmoji, setCustomEmoji] = useAtom(customEmojiAtom(instance));
  const [typedLetters, setLetters] = useAtom(typedLettersAtom(instance));
  const letters = typedLetters ?? (current.kind === "monogram" ? current.text : monogramOf(project.name));
  const monogram = letters.normalize("NFKC").trim().toUpperCase();
  const validMonogram = isValidMonogram(monogram);
  const icons = pickerIcons.filter((entry) => entry.name.includes(query.trim().toLowerCase()));
  const selections: Readonly<Record<IconMode, ProjectIcon>> = {
    icon: { kind: "icon", name: iconName, color },
    emoji: { kind: "emoji", emoji },
    monogram: { kind: "monogram", text: monogram, color },
  };
  const cannotSave = mode === "monogram" && !validMonogram;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Choose project icon</DialogTitle>
          <DialogDescription>Choose an icon, emoji, or monogram.</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-col gap-4">
          <ToggleGroup
            aria-label="Icon type"
            variant="outline"
            size="sm"
            value={[mode]}
            onValueChange={(next) => {
              const value = iconModes.find((candidate) => candidate.value === next[0])?.value;
              if (value) setMode(value);
            }}
          >
            {iconModes.map((candidate) => (
              <ToggleGroupItem key={candidate.value} value={candidate.value}>
                {candidate.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {mode === "emoji" ? null : <ColorPicker color={color} onChange={setColor} />}
          {mode === "icon" ? (
            <>
              <Input
                type="search"
                className="[&::-webkit-search-cancel-button]:hidden"
                value={query}
                aria-label="Search icons"
                placeholder="Search all icons"
                onChange={(event) => setQuery(event.currentTarget.value)}
              />
              <div className="h-40 overflow-y-auto">
                {icons.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">No icons found.</p>
                ) : (
                  <div className="grid grid-cols-8 gap-1 p-0.5 sm:grid-cols-10">
                    {icons.map((entry) => (
                      <button
                        key={entry.name}
                        type="button"
                        aria-label={entry.name}
                        aria-pressed={iconName === entry.name}
                        className={cn(
                          pressableClass,
                          iconName === entry.name && "border-border bg-accent",
                          textClassOf(color),
                        )}
                        onClick={() => setIconName(entry.name)}
                      >
                        <entry.Icon className="size-4" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
          {mode === "monogram" ? (
            <div className="flex items-center gap-4 py-2">
              <ProjectIconPreview
                icon={{ kind: "monogram", text: validMonogram ? monogram : monogramOf(project.name), color }}
                projectName={project.name}
                className="size-12"
              />
              <div className="flex-1 space-y-2">
                <label htmlFor="project-monogram" className="text-sm font-medium">
                  Letters
                </label>
                <Input
                  id="project-monogram"
                  value={letters}
                  onChange={(event) => setLetters(event.currentTarget.value)}
                  aria-describedby="project-monogram-hint"
                  aria-invalid={!validMonogram}
                  autoComplete="off"
                />
                <p id="project-monogram-hint" className="text-xs text-muted-foreground">
                  One or two letters or numbers.
                </p>
              </div>
            </div>
          ) : null}
          {mode === "emoji" ? (
            <>
              <div className="grid grid-cols-8 gap-1 p-0.5 sm:grid-cols-10">
                {projectEmojis.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-label={option}
                    aria-pressed={emoji === option}
                    className={cn(pressableClass, "text-xl", emoji === option && "border-border bg-accent")}
                    onClick={() => setEmoji(option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <div>
                <div className="mb-2 text-xs font-medium text-muted-foreground">Or paste any emoji</div>
                <Input
                  value={customEmoji}
                  aria-label="Custom emoji"
                  placeholder="Paste an emoji"
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    setCustomEmoji(value);
                    const pasted = value.match(/\p{Extended_Pictographic}/u)?.[0];
                    if (pasted) setEmoji(pasted);
                  }}
                />
              </div>
            </>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={cannotSave}
            onClick={() => {
              onSelect(selections[mode]);
              onClose();
            }}
          >
            Save icon
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ProjectIconFileDialog({
  onSelect,
  onClose,
}: {
  onSelect: (path: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useAtom(imageFileQueryAtom(useId()));
  const searchInputRef = useRef<HTMLInputElement>(null);
  const matches = imageFiles.filter((path) => path.toLowerCase().includes(query.trim().toLowerCase()));
  const select = (path: string) => {
    onSelect(path);
    onClose();
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        aria-label="Choose project icon"
        showCloseButton={false}
        initialFocus={searchInputRef}
        className="gap-0 p-0 sm:max-w-lg"
      >
        <DialogTitle className="sr-only">Choose project icon</DialogTitle>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (matches[0]) select(matches[0]);
          }}
        >
          <Input
            ref={searchInputRef}
            value={query}
            placeholder="Search image files…"
            className="h-11 rounded-none border-0 border-b px-4 shadow-none focus-visible:ring-0"
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
        </form>
        <div className="flex h-64 flex-col gap-0.5 overflow-y-auto p-2">
          {matches.map((path) => (
            <button
              key={path}
              type="button"
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start text-sm outline-none hover:bg-accent focus-visible:bg-accent"
              onClick={() => select(path)}
            >
              <RiImageLine className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{path.slice(path.lastIndexOf("/") + 1)}</span>
                <span className="block truncate text-xs text-muted-foreground">{path}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 border-t px-3 py-2 text-xs text-muted-foreground">
          <span>Select icon ↵</span>
          <Button
            size="xs"
            variant="ghost"
            className="ms-auto"
            onClick={() => select("~/Pictures/project-icon.png")}
          >
            Open in Finder
          </Button>
          <Button size="xs" variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
