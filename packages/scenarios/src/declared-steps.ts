/**
 * A Scenario declares each row that it shows in a step: `annotation: [{ type: "step", description: "TH-27.1" }]`.
 * The script of the decisions reads that list and starts no app, so the list must equal the steps that ran.
 */
export const declaredStepsProblem = (declared: ReadonlyArray<string>, ran: ReadonlyArray<string>) => {
  const notRun = declared.filter((id) => !ran.includes(id));
  const notDeclared = ran.filter((id) => !declared.includes(id));
  const problems = [
    ...(notRun.length === 0 ? [] : [`declares the step ${notRun.join(", ")} and did not run it`]),
    ...(notDeclared.length === 0 ? [] : [`ran the step ${notDeclared.join(", ")} and does not declare it`]),
  ];
  return problems.length === 0 ? undefined : `The Scenario ${problems.join(", and it ")}.`;
};
