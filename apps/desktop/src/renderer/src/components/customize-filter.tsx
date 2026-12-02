import { useAtom, useAtomInitialValues } from "@effect/atom-react";
import * as Atom from "effect/reactivity/Atom";
import { createContext, type ReactNode, use, useId } from "react";

import { toggle } from "../features/customize-places";
import { useConfiguration } from "./configuration-provider";

interface CustomizeFilterState {
  readonly places: readonly string[];
  readonly query: string;
}

interface CustomizeFilterActions {
  readonly setQuery: (query: string) => void;
  readonly togglePlace: (key: string) => void;
  readonly setPlaces: (places: readonly string[]) => void;
}

interface CustomizeFilterContextValue {
  readonly state: CustomizeFilterState;
  readonly actions: CustomizeFilterActions;
}

const CustomizeFilterContext = createContext<CustomizeFilterContextValue | null>(null);

export function useCustomizeFilter() {
  const value = use(CustomizeFilterContext);
  if (!value) throw new Error("Customize filter parts must render inside CustomizeFilterProvider");
  return value;
}

const placesAtom = Atom.family((_instance: string) => Atom.make<readonly string[]>([]));
const queryAtom = Atom.family((_instance: string) => Atom.make(""));

export function CustomizeFilterProvider({ children }: { children: ReactNode }) {
  const {
    meta: { places: placeAxis },
  } = useConfiguration();
  const instance = useId();
  useAtomInitialValues([[placesAtom(instance), placeAxis.allPlaceKeys]]);
  const [places, setPlaces] = useAtom(placesAtom(instance));
  const [query, setQuery] = useAtom(queryAtom(instance));
  const togglePlace = (key: string) => setPlaces((current) => toggle(current, key));

  const value: CustomizeFilterContextValue = {
    state: { places, query },
    actions: {
      setQuery,
      setPlaces,
      togglePlace,
    },
  };

  return <CustomizeFilterContext value={value}>{children}</CustomizeFilterContext>;
}
