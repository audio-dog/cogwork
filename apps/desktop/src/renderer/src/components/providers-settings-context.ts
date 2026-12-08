import { createContext } from "react";

import type { ProvidersValue } from "./providers-settings-provider";

export const ProvidersContext = createContext<ProvidersValue | null>(null);
