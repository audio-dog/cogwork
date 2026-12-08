import { createContext } from "react";

interface CustomizeFilterState {
  readonly places: readonly string[];
  readonly query: string;
}

interface CustomizeFilterActions {
  readonly setQuery: (query: string) => void;
  readonly togglePlace: (key: string) => void;
  readonly setPlaces: (places: readonly string[]) => void;
}

export interface CustomizeFilterContextValue {
  readonly state: CustomizeFilterState;
  readonly actions: CustomizeFilterActions;
}

export const CustomizeFilterContext = createContext<CustomizeFilterContextValue | null>(null);
