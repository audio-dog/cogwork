// PROTOTYPE — throwaway. The place of the Workflows and the Runs (wayfinder ticket #1755): the
// variant in the search param `layout`, and the filters of the Runs. Delete this file with the
// other layout-prototype files.

import { useAtom } from "@effect/atom-react";
import { useNavigate, useSearch } from "@tanstack/react-router";

import { layoutPrototypeRunsAtoms, type PlaceVariant, placeVariantOf } from "../store/layout-prototype-runs";
import { usePrototype } from "./layout-prototype-context";
import { filterRuns } from "./layout-prototype-runs-data";

export function usePlaceVariant() {
  const variant = placeVariantOf(useSearch({ from: "/layout-prototype" }).layout);
  const navigate = useNavigate({ from: "/layout-prototype" });
  const setVariant = (next: PlaceVariant) =>
    navigate({ search: (current) => ({ ...current, layout: next }), replace: true });
  return { variant, setVariant };
}

export function useRunFilters() {
  const { state, meta } = usePrototype();
  const [group, setGroup] = useAtom(layoutPrototypeRunsAtoms.group);
  const [workflow, setWorkflow] = useAtom(layoutPrototypeRunsAtoms.workflow);
  const [listFilter, setListFilter] = useAtom(layoutPrototypeRunsAtoms.listFilter);
  const runs = filterRuns(meta.threads, { group, workflow, projectScope: state.projectScope });
  const allGroups = filterRuns(meta.threads, { group: "all", workflow, projectScope: state.projectScope });
  return { group, setGroup, workflow, setWorkflow, listFilter, setListFilter, runs, allGroups };
}
