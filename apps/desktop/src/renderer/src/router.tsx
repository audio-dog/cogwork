import { createMemoryHistory, createRouter } from "@tanstack/react-router";

import { RouteError } from "./components/route-error";
import { reportRendererError } from "./features/report-error";
import { routeTree } from "./routeTree.gen";
import {
  initialEntriesWithPrototype,
  keepPrototypePlaceInHash,
} from "./store/workflow-editor-prototype-location";

export const router = createRouter({
  routeTree,
  history: createMemoryHistory({ initialEntries: initialEntriesWithPrototype() }),
  defaultErrorComponent: RouteError,
  defaultOnCatch: (error) => reportRendererError(error, "router"),
});

keepPrototypePlaceInHash(router.history);

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
  interface StaticDataRouteOption {
    pageTitle?: string;
  }
}
