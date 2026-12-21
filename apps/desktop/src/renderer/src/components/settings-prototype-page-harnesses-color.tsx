// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Input } from "@cogwork/ui/components/input";
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import { useAtom, useAtomInitialValues } from "@effect/atom-react";
import { RiAddLine, RiCloseLine } from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { useId } from "react";

const fallbackAccentColor = "#3b82f6";
const hexPattern = /^#[\da-f]{6}$/i;

const channelHex = (channel: number) =>
  Math.round(channel * 255)
    .toString(16)
    .padStart(2, "0");

function hueToHex(hue: number) {
  const saturation = 0.7;
  const lightness = 0.5;
  const amplitude = saturation * Math.min(lightness, 1 - lightness);
  const channel = (offset: number) => {
    const position = (offset + hue / 30) % 12;
    return lightness - amplitude * Math.max(-1, Math.min(position - 3, 9 - position, 1));
  };
  return `#${channelHex(channel(0))}${channelHex(channel(8))}${channelHex(channel(4))}`;
}

const hueAtom = Atom.family((_instance: string) => Atom.make(217));
const draftColorAtom = Atom.family((_instance: string) => Atom.make(fallbackAccentColor));

export function AccentColorPicker({
  displayName,
  value,
  onCommit,
}: {
  displayName: string;
  value: string | null;
  onCommit: (value: string | null) => void;
}) {
  const instance = useId();
  useAtomInitialValues([[draftColorAtom(instance), value ?? fallbackAccentColor]]);
  const [hue, setHue] = useAtom(hueAtom(instance));
  const [draft, setDraft] = useAtom(draftColorAtom(instance));
  const preview = (color: string) => {
    setDraft(color);
    if (value !== null && hexPattern.test(color)) onCommit(color);
  };
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            className="text-muted-foreground"
            style={value ? { backgroundColor: value } : undefined}
            aria-label={
              value ? `Change accent color for ${displayName}` : `Add accent color for ${displayName}`
            }
          />
        }
      >
        {value ? <span className="sr-only">Change accent color</span> : <RiAddLine aria-hidden />}
      </PopoverTrigger>
      <PopoverContent side="bottom" align="start" sideOffset={6} className="w-56 gap-0 p-0">
        <div className="grid gap-3 p-3">
          <div aria-hidden className="h-8 rounded-md" style={{ backgroundColor: draft }} />
          <input
            type="range"
            min={0}
            max={359}
            value={hue}
            aria-label="Accent color hue"
            className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[linear-gradient(to_right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)]"
            onChange={(event) => {
              const next = Number(event.target.value);
              setHue(next);
              preview(hueToHex(next));
            }}
          />
          <Input
            className="h-7 font-mono"
            value={draft}
            aria-label="Custom hex accent color"
            spellCheck={false}
            onChange={(event) => preview(event.target.value)}
          />
          {value ? null : (
            <Button size="sm" disabled={!hexPattern.test(draft)} onClick={() => onCommit(draft)}>
              Add color
            </Button>
          )}
        </div>
        {value ? (
          <div className="border-t border-border/60 p-1">
            <Button
              size="sm"
              variant="ghost"
              className="w-full justify-start text-muted-foreground"
              onClick={() => onCommit(null)}
            >
              <RiCloseLine className="size-3.5" aria-hidden />
              Clear color
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
