// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@cogwork/ui/components/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtom } from "@effect/atom-react";
import { RiAddLine, RiBrushLine, RiFileCopyLine, RiMoonLine, RiSunLine } from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { type ReactNode, useId } from "react";

import { useSettingsSearchTarget } from "./settings-prototype-layout";
import { colorSchemeTargetId, themesTargetId } from "./settings-prototype-page-appearance-data";
import {
  standardThemeId,
  type ThemeAppearance,
  type ThemeCard,
  themeCardOf,
  themeCards,
  type ThemeMode,
  type ThemePreviewColors,
  themePreviewRenderSpecs,
} from "./settings-prototype-page-appearance-theme-data";

const wireframeLine = "rgb(127 127 127 / 0.25)";

const wireframeClips: Readonly<Record<"left" | "right", string>> = {
  left: "polygon(0 0, calc(50% - 1px) 0, calc(50% - 1px) 100%, 0 100%)",
  right: "polygon(calc(50% + 1px) 0, 100% 0, 100% 100%, calc(50% + 1px) 100%)",
};

const wireframeStatusColors = (colors: ThemePreviewColors) => ["#34d399", colors.messageAction, "#fbbf24"];

function ThemeWireframePane({ colors, clip }: { colors: ThemePreviewColors; clip?: "left" | "right" }) {
  return (
    <span className="absolute inset-0" style={clip ? { clipPath: wireframeClips[clip] } : undefined}>
      <span className="absolute inset-0" style={{ backgroundColor: colors.canvas }} />
      <span
        className="absolute inset-y-0 left-0 w-[22%]"
        style={{ backgroundColor: colors.sidebar, boxShadow: `inset -1px 0 0 ${wireframeLine}` }}
      />
      <span
        className="absolute top-[8%] left-[3%] h-[8%] w-[16%] rounded-md"
        style={{ backgroundColor: colors.surface, boxShadow: `inset 0 0 0 1px ${wireframeLine}` }}
      />
      <span
        className="absolute top-[22%] left-[3%] h-[7%] w-[16%] rounded-md"
        style={{ backgroundColor: colors.accentSurface }}
      />
      <span
        className="absolute top-[32%] left-[3%] h-[7%] w-[16%] rounded-md"
        style={{ backgroundColor: colors.messageSurface, opacity: 0.7 }}
      />
      <span
        className="absolute top-[42%] left-[3%] h-[7%] w-[16%] rounded-md"
        style={{ backgroundColor: colors.messageSurface, opacity: 0.5 }}
      />
      <span
        className="absolute top-[11%] right-[28%] h-[9%] w-[24%] rounded-lg"
        style={{ backgroundColor: colors.messageSurface }}
      />
      <span
        className="absolute top-[28%] left-[27%] h-[5%] w-[34%] rounded-sm"
        style={{ backgroundColor: wireframeLine }}
      />
      <span
        className="absolute top-[38%] left-[27%] h-[5%] w-[26%] rounded-sm"
        style={{ backgroundColor: wireframeLine }}
      />
      <span
        className="absolute right-[6%] bottom-[8%] left-[26%] flex h-[15%] items-center justify-between rounded-md px-1"
        style={{ backgroundColor: colors.surface, boxShadow: `inset 0 0 0 1px ${wireframeLine}` }}
      >
        <span
          className="block h-[26%] w-[34%] rounded-full"
          style={{ backgroundColor: wireframeLine, opacity: 0.7 }}
        />
        <span
          className="block aspect-square h-[58%] rounded-full"
          style={{ backgroundColor: colors.messageAction }}
        />
      </span>
      <span
        className="absolute top-[8%] right-[5%] h-[46%] w-[20%] rounded-lg"
        style={{
          backgroundColor: colors.surface,
          boxShadow: `inset 0 0 0 1px ${wireframeLine}, 0 2px 5px rgb(0 0 0 / 0.14)`,
        }}
      >
        {wireframeStatusColors(colors).map((statusColor, row) => (
          <span
            className="absolute right-[11%] left-[11%] flex items-center gap-1"
            key={statusColor}
            style={{ top: `${10 + row * 30}%`, height: "20%" }}
          >
            <span
              className="block aspect-square h-[26%] rounded-full"
              style={{ backgroundColor: statusColor, opacity: 0.55 }}
            />
            <span className="block h-[30%] w-[52%] rounded-sm" style={{ backgroundColor: wireframeLine }} />
          </span>
        ))}
      </span>
    </span>
  );
}

interface ThemeOwners {
  readonly light: string;
  readonly dark: string;
}

const ownerColors = (owners: ThemeOwners, appearance: ThemeAppearance) =>
  themeCardOf(owners[appearance]).colors[appearance];

const modeTiles: ReadonlyArray<{
  readonly mode: ThemeMode;
  readonly label: string;
  readonly ariaLabel: string;
  readonly panes: ReadonlyArray<{ readonly appearance: ThemeAppearance; readonly clip?: "left" | "right" }>;
}> = [
  {
    mode: "system",
    label: "System",
    ariaLabel: "Follow the system appearance",
    panes: [
      { appearance: "light", clip: "left" },
      { appearance: "dark", clip: "right" },
    ],
  },
  { mode: "light", label: "Light", ariaLabel: "Use light mode", panes: [{ appearance: "light" }] },
  { mode: "dark", label: "Dark", ariaLabel: "Use dark mode", panes: [{ appearance: "dark" }] },
];

function ModeTiles({
  mode,
  owners,
  onModeChange,
}: {
  mode: ThemeMode;
  owners: ThemeOwners;
  onModeChange: (mode: ThemeMode) => void;
}) {
  return (
    <fieldset aria-label="Appearance mode" className="grid w-full min-w-0 grid-cols-3 gap-3">
      {modeTiles.map((tile) => (
        <button
          aria-label={tile.ariaLabel}
          aria-pressed={mode === tile.mode}
          className={cn(
            "flex cursor-pointer flex-col items-stretch gap-1.5 rounded-xl border p-2 transition-colors outline-none focus-visible:outline-2 focus-visible:-outline-offset-7 focus-visible:outline-foreground/60 focus-visible:outline-solid",
            mode === tile.mode
              ? "border-transparent bg-accent/30 ring-2 ring-ring ring-inset"
              : "border-border/70 bg-card/60 hover:bg-accent/10",
          )}
          key={tile.mode}
          onClick={() => onModeChange(tile.mode)}
          type="button"
        >
          <span
            aria-hidden
            className="relative block h-[8.75rem] w-full overflow-hidden rounded-lg border border-border/60"
          >
            {tile.panes.map((pane) => (
              <ThemeWireframePane
                clip={pane.clip}
                colors={ownerColors(owners, pane.appearance)}
                key={pane.appearance}
              />
            ))}
          </span>
          <span
            className={cn(
              "flex items-center justify-center text-xs font-medium",
              mode === tile.mode ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {tile.label}
          </span>
        </button>
      ))}
    </fieldset>
  );
}

function ThemePreviewCircle({ colors, mode }: { colors: ThemePreviewColors; mode: ThemeAppearance }) {
  const spec = themePreviewRenderSpecs[mode];
  return (
    <span
      aria-hidden
      className="relative block size-14 shrink-0 overflow-hidden rounded-full border-2 border-background"
      style={{ boxShadow: spec.edgeShadow }}
    >
      <span
        className="absolute inset-0 rounded-full"
        style={{
          backgroundColor: `color-mix(in oklab, ${colors.canvas} 80%, ${spec.baseTarget})`,
          backgroundImage: [
            `radial-gradient(circle at ${spec.accentPosition} in oklab, ${colors.accent} 0%, color-mix(in oklab, ${colors.accent} ${spec.accentMiddleOpacity}%, transparent) 28%, transparent 58%)`,
            `radial-gradient(circle at ${spec.actionPosition} in oklab, color-mix(in oklab, ${colors.messageAction} 45%, transparent) 0%, transparent 55%)`,
          ].join(", "),
          filter: "blur(3px)",
          transform: "scale(1.1)",
        }}
      />
    </span>
  );
}

const circleModes: ReadonlyArray<{
  readonly mode: ThemeAppearance;
  readonly tooltip: string;
  readonly icon: typeof RiSunLine;
}> = [
  { mode: "light", tooltip: "Use for light mode only", icon: RiSunLine },
  { mode: "dark", tooltip: "Use for dark mode only", icon: RiMoonLine },
];

function ThemeLibraryCard({
  card,
  owners,
  onUse,
  onUseMode,
  onDuplicate,
}: {
  card: ThemeCard;
  owners: ThemeOwners;
  onUse: () => void;
  onUseMode: (mode: ThemeAppearance) => void;
  onDuplicate: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <div
            role="presentation"
            className="cursor-pointer overflow-hidden rounded-xl border border-border/70 bg-card/60 transition-colors hover:bg-accent/10"
            onClick={onUse}
          />
        }
      >
        <div className="flex min-h-16 items-center justify-center gap-2.5 px-3 pt-3">
          {circleModes.map((circle) => (
            <Tooltip key={circle.mode}>
              <TooltipTrigger
                render={
                  <button
                    aria-label={`Use ${card.label} ${circle.mode} mode`}
                    aria-pressed={owners[circle.mode] === card.id}
                    className={cn(
                      "relative flex size-[68px] shrink-0 transform-gpu cursor-pointer items-center justify-center rounded-full p-1.5 transition-transform outline-none hover:scale-105 focus-visible:outline-2 focus-visible:-outline-offset-5 focus-visible:outline-foreground/60 focus-visible:outline-solid",
                      owners[circle.mode] === card.id && "hover:scale-100",
                    )}
                    onClick={(event) => {
                      event.stopPropagation();
                      onUseMode(circle.mode);
                    }}
                    type="button"
                  />
                }
              >
                <ThemePreviewCircle colors={card.colors[circle.mode]} mode={circle.mode} />
                {owners[circle.mode] === card.id ? (
                  <>
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-0 rounded-full"
                      style={{ boxShadow: "inset 0 0 0 2px var(--ring)" }}
                    />
                    <span
                      aria-hidden
                      className="pointer-events-none absolute right-0.5 bottom-0.5 flex size-5 items-center justify-center rounded-full border border-border/70 bg-background text-foreground shadow-sm"
                    >
                      <circle.icon className="size-3" />
                    </span>
                  </>
                ) : null}
              </TooltipTrigger>
              <TooltipContent side="top">{circle.tooltip}</TooltipContent>
            </Tooltip>
          ))}
        </div>
        <div className="flex items-center gap-2 px-3 pt-2 pb-3">
          <div className="min-w-0 flex-1">
            <button
              aria-label={`Use ${card.label} theme`}
              className="min-w-0 cursor-pointer truncate rounded-sm text-left text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onUse();
              }}
            >
              {card.label}
            </button>
          </div>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  aria-label={`Duplicate ${card.label}`}
                  size="icon-xs"
                  variant="ghost"
                  onClick={(event) => {
                    event.stopPropagation();
                    onDuplicate();
                  }}
                />
              }
            >
              <RiFileCopyLine />
            </TooltipTrigger>
            <TooltipContent side="top">Duplicate theme</TooltipContent>
          </Tooltip>
        </div>
      </TooltipTrigger>
      <TooltipContent side="top">Use for both light and dark</TooltipContent>
    </Tooltip>
  );
}

type ThemeDialog = "editor" | "import";

const themeDialogs: Readonly<Record<ThemeDialog, { readonly title: string; readonly body: string }>> = {
  editor: { title: "Create theme", body: "The theme editor is not in this prototype." },
  import: { title: "Add a theme", body: "The theme import is not in this prototype." },
};

function SearchTargetBlock({ id, children }: { id: string; children: ReactNode }) {
  const targetRef = useSettingsSearchTarget<HTMLDivElement>(id);
  return (
    <div id={id} ref={targetRef} tabIndex={-1} className="space-y-3 rounded-xl outline-none">
      {children}
    </div>
  );
}

const themeModeAtom = Atom.family((_instance: string) => Atom.make<ThemeMode>("system"));
const themeOwnersAtom = Atom.family((_instance: string) =>
  Atom.make<ThemeOwners>({ light: standardThemeId, dark: standardThemeId }),
);
const openThemeDialogAtom = Atom.family((_instance: string) => Atom.make<ThemeDialog | null>(null));
const shownThemeDialogAtom = Atom.family((_instance: string) => Atom.make<ThemeDialog>("editor"));

export function ColorsAndThemesSection() {
  const targetRef = useSettingsSearchTarget<HTMLElement>("colors-themes");
  const instance = useId();
  const [mode, setMode] = useAtom(themeModeAtom(instance));
  const [owners, setOwners] = useAtom(themeOwnersAtom(instance));
  const [openDialog, setOpenDialog] = useAtom(openThemeDialogAtom(instance));
  const [shownDialog, setShownDialog] = useAtom(shownThemeDialogAtom(instance));
  const showDialog = (dialog: ThemeDialog) => {
    setShownDialog(dialog);
    setOpenDialog(dialog);
  };
  return (
    <section id="colors-themes" ref={targetRef} tabIndex={-1} className="space-y-3 outline-none">
      <h2 className="sr-only">Colors & themes</h2>
      <SearchTargetBlock id={colorSchemeTargetId}>
        <h3 className="flex min-h-7 items-center px-3 text-base font-semibold text-foreground sm:px-4">
          Color scheme
        </h3>
        <ModeTiles mode={mode} owners={owners} onModeChange={setMode} />
      </SearchTargetBlock>
      <SearchTargetBlock id={themesTargetId}>
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-3 px-3 pt-5 sm:px-4">
          <h3 className="text-base font-semibold text-foreground">Themes</h3>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button size="xs" variant="outline" onClick={() => showDialog("editor")}>
              <RiBrushLine />
              Create theme
            </Button>
            <Button size="xs" variant="outline" onClick={() => showDialog("import")}>
              <RiAddLine />
              Add theme
            </Button>
          </div>
        </div>
        <div
          className="grid w-full gap-2"
          style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 16rem), 1fr))" }}
        >
          {themeCards.map((card) => (
            <ThemeLibraryCard
              card={card}
              key={card.id}
              owners={owners}
              onDuplicate={() => showDialog("editor")}
              onUse={() => setOwners({ light: card.id, dark: card.id })}
              onUseMode={(appearance) => setOwners({ ...owners, [appearance]: card.id })}
            />
          ))}
        </div>
      </SearchTargetBlock>
      <Dialog open={openDialog !== null} onOpenChange={(open) => setOpenDialog(open ? shownDialog : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{themeDialogs[shownDialog].title}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{themeDialogs[shownDialog].body}</p>
        </DialogContent>
      </Dialog>
    </section>
  );
}
