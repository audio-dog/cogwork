import { createContext } from "react";

export interface RightPanelWidthActions {
  setWidth: (width: number) => void;
  reset: () => void;
}

export const RightPanelWidthContext = createContext<RightPanelWidthActions | null>(null);
