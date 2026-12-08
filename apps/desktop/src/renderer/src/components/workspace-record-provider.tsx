import { type ReactNode, use } from "react";

import { WorkspaceRecordContext, type WorkspaceRecordValue } from "./workspace-record-context";

export function useWorkspaceRecord() {
  const value = use(WorkspaceRecordContext);
  if (!value) throw new Error("Workspace record rows must render inside a WorkspaceRecord.Provider");
  return value;
}

export function WorkspaceRecordProvider({
  value,
  children,
}: {
  readonly value: WorkspaceRecordValue;
  readonly children: ReactNode;
}) {
  return <WorkspaceRecordContext value={value}>{children}</WorkspaceRecordContext>;
}
