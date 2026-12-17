// PROTOTYPE — throwaway route for the chat home layout prototype (wayfinder ticket #1535): the
// app shell with the chat as the home screen. The maintainer chose the layout "Chat shell,
// Workflows page" from three, and the one-row header of the thread list from three. The route is
// outside `/_app`, so the prototype owns the full window.
// Delete this route with components/layout-prototype*.{ts,tsx,css}, store/layout-prototype*.ts,
// components/prototype-switcher.tsx, and the dependencies `@shadcn/helpers`, `@tanstack/ai-client`
// and `@tanstack/ai-react` of apps/desktop.

import { createFileRoute } from "@tanstack/react-router";

import { LayoutPrototypeProvider } from "../components/layout-prototype-provider";
import { LayoutPrototypeShell } from "../components/layout-prototype-shell";

function LayoutPrototypePage() {
  return (
    <LayoutPrototypeProvider>
      <LayoutPrototypeShell />
    </LayoutPrototypeProvider>
  );
}

export const Route = createFileRoute("/layout-prototype")({
  component: LayoutPrototypePage,
});
