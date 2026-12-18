interface FinishedScenario {
  readonly status: string | undefined;
  readonly tags: ReadonlyArray<string>;
  readonly declaredSteps: ReadonlyArray<string>;
  readonly ranSteps: ReadonlyArray<string>;
}

const stepsProblem = (declared: ReadonlyArray<string>, ran: ReadonlyArray<string>) => {
  const notRun = declared.filter((id) => !ran.includes(id));
  const notDeclared = ran.filter((id) => !declared.includes(id));
  const problems = [
    ...(notRun.length === 0 ? [] : [`declares the step ${notRun.join(", ")} and did not run it`]),
    ...(notDeclared.length === 0 ? [] : [`ran the step ${notDeclared.join(", ")} and does not declare it`]),
  ];
  return problems.length === 0 ? undefined : `The Scenario ${problems.join(", and it ")}.`;
};

// `pnpm decisions` reads the tags and the declared steps of a Scenario with no run, and takes them as
// a proof. So a Scenario that names a row must run, and its declared steps must be the steps that ran.
export const namedRowsProblem = ({ status, tags, declaredSteps, ranSteps }: FinishedScenario) => {
  const namesRow = tags.length > 0 || declaredSteps.length > 0;
  if (status === "skipped" && namesRow) return "The Scenario names a row and did not run.";
  return status === "passed" ? stepsProblem(declaredSteps, ranSteps) : undefined;
};
