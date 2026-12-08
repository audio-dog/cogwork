import { createContext } from "react";

import type { WorkspacesValue } from "./workspaces-provider";

export const WorkspacesContext = createContext<WorkspacesValue | null>(null);
