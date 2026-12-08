import { useAtom, useAtomInitialValues } from "@effect/atom-react";
import * as Atom from "effect/reactivity/Atom";
import { type ReactNode, use, useId } from "react";

import { toggle } from "../features/customize-places";
import { useConfiguration } from "./configuration-provider";
import { CustomizeFilterContext, type CustomizeFilterContextValue } from "./customize-filter-context";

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
