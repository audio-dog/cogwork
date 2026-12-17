// PROTOTYPE — throwaway. The floating bar that switches the variants of a UI prototype. It is not
// part of the design that a person judges. Hidden in a production build. Delete this file with the
// layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@cogwork/ui/components/popover";
import { Separator } from "@cogwork/ui/components/separator";
import { useKeyboardEvent } from "@react-hookz/web";
import { RiArrowLeftSLine, RiArrowRightSLine, RiInformationLine, RiLogoutBoxLine } from "@remixicon/react";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export interface CyclerOption<Key extends string> {
  readonly key: Key;
  readonly name: string;
}

interface CyclerProps<Key extends string> {
  readonly label: string;
  readonly options: ReadonlyArray<CyclerOption<Key>>;
  readonly current: Key;
  readonly onSelect: (key: Key) => void;
}

function neighbour<Key extends string>(cycler: CyclerProps<Key>, delta: number) {
  const index = Math.max(
    0,
    cycler.options.findIndex((option) => option.key === cycler.current),
  );
  return cycler.options[(index + delta + cycler.options.length) % cycler.options.length].key;
}

export function PrototypeCycler<Key extends string>(cycler: CyclerProps<Key>) {
  const active = cycler.options.find((option) => option.key === cycler.current) ?? cycler.options[0];
  return (
    <div className="flex items-center gap-1">
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={`Previous ${cycler.label}`}
        onClick={() => cycler.onSelect(neighbour(cycler, -1))}
      >
        <RiArrowLeftSLine />
      </Button>
      <span className="px-1 text-xs font-medium whitespace-nowrap" data-prototype-current={cycler.label}>
        <span className="text-muted-foreground">{cycler.label} </span>
        {active.key} · {active.name}
      </span>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={`Next ${cycler.label}`}
        onClick={() => cycler.onSelect(neighbour(cycler, 1))}
      >
        <RiArrowRightSLine />
      </Button>
    </div>
  );
}

const isTextField = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select"));

const isArrowKey = (event: KeyboardEvent) => event.key === "ArrowLeft" || event.key === "ArrowRight";

/** The left and right arrow keys step through the options, but not while a person types. */
export function PrototypeArrowKeys<Key extends string>(cycler: CyclerProps<Key>) {
  useKeyboardEvent(
    (event) => isArrowKey(event) && !isTextField(event.target),
    (event) => cycler.onSelect(neighbour(cycler, event.key === "ArrowLeft" ? -1 : 1)),
    [cycler.current],
  );
  return null;
}

export function PrototypeNotes({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger render={<Button size="sm" variant="ghost" />}>
        <RiInformationLine data-icon="inline-start" />
        What this decides
      </PopoverTrigger>
      <PopoverContent side="top" align="center" className="w-[26rem]">
        <PopoverHeader>
          <PopoverTitle>{title}</PopoverTitle>
        </PopoverHeader>
        {children}
      </PopoverContent>
    </Popover>
  );
}

export function PrototypeSwitcher({ children }: { children: ReactNode }) {
  if (import.meta.env.PROD) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-50 flex justify-center [-webkit-app-region:no-drag]">
      <div className="pointer-events-auto flex items-center gap-1 rounded-full border bg-foreground/5 px-1.5 py-1 shadow-lg backdrop-blur-md">
        {children}
        <Separator orientation="vertical" className="mx-1 h-5" />
        <Button size="sm" variant="ghost" nativeButton={false} render={<Link to="/" />}>
          <RiLogoutBoxLine data-icon="inline-start" />
          Exit
        </Button>
      </div>
    </div>
  );
}
