import { createContext } from "react";

import type { ActivitySession } from "./activity-session";

// The seam: consumers read the session value, and only the live provider knows it comes from the
// daemon event atom. A test renders this context with a literal session instead.
export const ActivitySessionContext = createContext<ActivitySession | null>(null);
