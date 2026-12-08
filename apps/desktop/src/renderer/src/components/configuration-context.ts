import { createContext } from "react";

import type { ConfigurationContextValue } from "./configuration-provider";

export const ConfigurationContext = createContext<ConfigurationContextValue | null>(null);
