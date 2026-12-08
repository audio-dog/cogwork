import { createContext } from "react";

import type { CatalogMenuValue } from "./workflow-catalog-menu";

export const CatalogMenuContext = createContext<CatalogMenuValue | null>(null);
