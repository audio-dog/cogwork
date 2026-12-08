import { createContext } from "react";

import type { ConnectionsValue } from "./connections-provider";

export const ConnectionsContext = createContext<ConnectionsValue | null>(null);
