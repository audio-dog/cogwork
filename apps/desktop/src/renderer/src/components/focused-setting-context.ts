import { createContext } from "react";

export const FocusedSettingContext = createContext<{ focus?: string; jump?: number }>({});
