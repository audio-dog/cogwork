import { createContext } from "react";

interface ImportReviewValue {
  readonly marks: ReadonlySet<string>;
  readonly dismiss: (mark: string) => void;
}

export const ImportReviewContext = createContext<ImportReviewValue | null>(null);
