// PROTOTYPE — throwaway. The shell of the app with the chat as the home screen (wayfinder ticket
// #1535). Wayfinder ticket #1755 puts the Workflows and the Runs into the main layout (WE-D5,
// WE-D8): the search param `layout` selects one of three variants, and each variant decides what
// the left sidebar lists and which main view shows. The shared parts are in
// `layout-prototype-frame.tsx`.
// Delete this file with the other layout-prototype files.

import "./layout-prototype.css";
import { TooltipProvider } from "@cogwork/ui/components/tooltip";

import { usePlaceVariant } from "./layout-prototype-runs-state";
import { VariantSidebarModes } from "./layout-prototype-runs-variant-a";
import { VariantOneList } from "./layout-prototype-runs-variant-b";
import { VariantRunsPage } from "./layout-prototype-runs-variant-c";
import { VariantCombined } from "./layout-prototype-runs-variant-d";

const variants = {
  A: VariantSidebarModes,
  B: VariantOneList,
  C: VariantRunsPage,
  D: VariantCombined,
} as const;

function ShellVariant() {
  const { variant } = usePlaceVariant();
  const Variant = variants[variant];
  return <Variant />;
}

/**
 * One `TooltipProvider` for the shell. All tooltips below it are one delay group, as in t3code:
 * the first opens after 600 ms, and the next opens with no delay if the pointer gets to it in
 * 400 ms. A provider for each part of the window makes a group for each part, and the delay starts
 * again between them. The 100 ms before a close is the time that t3code gives.
 */
export function LayoutPrototypeShell() {
  return (
    <TooltipProvider delay={600} closeDelay={100} timeout={400}>
      <ShellVariant />
    </TooltipProvider>
  );
}
