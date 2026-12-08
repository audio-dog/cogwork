import { createContext } from "react";

import type { FunnelFilterContextValue } from "./funnel-filter";

export const FunnelFilterContext = createContext<FunnelFilterContextValue | null>(null);
