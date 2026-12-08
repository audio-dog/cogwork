import { createContext } from "react";

import type { ThemeProviderState } from "#components/theme-provider";

export const ThemeProviderContext = createContext<ThemeProviderState | undefined>(undefined);
