import {
  uncovered,
  type WorkflowOperation,
  type WorkflowQuestion,
  type WorkflowQuestionChoice,
} from "@cogwork/contracts";
import { Alert, AlertDescription } from "@cogwork/ui/components/alert";
import { Badge } from "@cogwork/ui/components/badge";
import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { RiAddLine, RiArrowDownSLine, RiErrorWarningLine } from "@remixicon/react";

import { freshNodeId, yesOrNoQuestion } from "../features/workflow-defaults";
import { type Answers, answersKey, transitionAt } from "../features/workflow-edits";
import { WorkflowEditInput } from "../features/working-copy";
import { useWorkingCopy } from "../features/working-copy-provider";
import { BufferedInput } from "./buffered-field";
import { OutcomeActions, OutcomeHeading, RemoveOnHover } from "./operation-outcomes-actions";
import {
  Outcome,
  operationIn,
  Provider,
  questionIn,
  useOperationOutcomes,
} from "./operation-outcomes-context";
import { ProblemMark, problemsAt, problemTargetId } from "./workflow-problems";

const namesQuestions = (operation: WorkflowOperation) => operation.questions.length > 1;

function conditionPart(question: WorkflowQuestion, when: Answers) {
  const answer = when.find((candidate) => candidate.question === question.id);
  if (!answer) return [];
  const choice = question.choices.find(({ id }) => id === answer.choice);
  return [{ questionId: question.id, choice: choice?.name ?? answer.choice }];
}

function ConditionBadges({ when }: { readonly when: Answers }) {
  const {
    state: { operation },
  } = useOperationOutcomes();
  const parts = operation.questions.flatMap((question) => conditionPart(question, when));
  if (parts.length === 0) {
    return (
      <Badge variant="outline" className="font-normal">
        Every time
      </Badge>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-1">
      {parts.map((part) => (
        <Badge key={part.questionId} variant="secondary" className="font-mono text-[11px] font-normal">
          {namesQuestions(operation) ? (
            <span className="text-muted-foreground">{part.questionId}</span>
          ) : null}
          {part.choice}
        </Badge>
      ))}
    </span>
  );
}

function OutcomeName({
  question,
  choice,
}: {
  readonly question: WorkflowQuestion;
  readonly choice: WorkflowQuestionChoice;
}) {
  const {
    state: { operation },
    meta: { problems, workflowDocument },
  } = useOperationOutcomes();
  const { actions } = useWorkingCopy();
  const name = actions.field(
    (record) =>
      questionIn(record, operation, question)?.choices.find(({ id }) => id === choice.id)?.name ?? "",
    (text) => [
      WorkflowEditInput.RenameChoice({
        operation: operation.id,
        question: question.id,
        choice: choice.id,
        name: text,
      }),
    ],
  );
  return (
    <span className="flex w-56 max-w-full min-w-0 items-center gap-0.5">
      <BufferedInput
        value={name.value}
        label={`Outcome ${question.choices.indexOf(choice) + 1}`}
        className="h-7 flex-1 px-1.5 font-mono text-[13px]"
        save={name.save}
      />
      <ProblemMark
        problems={problemsAt(problems, { operation: operation.id, question: question.id, choice: choice.id })}
        workflowDocument={workflowDocument}
      />
      {question.choices.length > 1 ? (
        <RemoveOnHover
          label={`Remove ${choice.name}`}
          className="group-hover/row:opacity-100"
          onRemove={() =>
            actions.edit([
              WorkflowEditInput.RemoveChoice({
                operation: operation.id,
                question: question.id,
                choice: choice.id,
              }),
            ])
          }
        />
      ) : null}
    </span>
  );
}

function QuestionLine({ question }: { readonly question: WorkflowQuestion }) {
  const {
    state: { operation },
    meta: { problems, workflowDocument },
  } = useOperationOutcomes();
  const { actions } = useWorkingCopy();
  const label = `Question ${operation.questions.indexOf(question) + 1}`;
  const text = actions.field(
    (record) => questionIn(record, operation, question)?.text ?? "",
    (written) => [
      WorkflowEditInput.SetQuestionText({ operation: operation.id, question: question.id, text: written }),
    ],
  );
  return (
    <div className="group/question flex items-center gap-2 px-3 pt-3 pb-1">
      <BufferedInput
        value={text.value}
        placeholder="Question"
        label={label}
        className="h-7 flex-1 text-sm font-medium"
        save={text.save}
      />
      <ProblemMark
        problems={problemsAt(problems, { operation: operation.id, question: question.id, choice: null })}
        workflowDocument={workflowDocument}
      />
      <RemoveOnHover
        label={`Remove ${label.toLowerCase()}`}
        className="group-hover/question:opacity-100"
        onRemove={() =>
          actions.edit([WorkflowEditInput.RemoveQuestion({ operation: operation.id, question: question.id })])
        }
      />
    </div>
  );
}

function QuestionBlock({ question }: { readonly question: WorkflowQuestion }) {
  const {
    state: { operation },
  } = useOperationOutcomes();
  const { actions } = useWorkingCopy();
  return (
    <div
      id={problemTargetId({ operation: operation.id, question: question.id })}
      className="flex flex-col border-b pb-2 last:border-b-0"
    >
      <QuestionLine question={question} />
      <div className="flex flex-col divide-y divide-border/60">
        {question.choices.map((choice) => (
          <Outcome key={choice.id} when={[{ question: question.id, choice: choice.id }]}>
            <OutcomeHeading>
              <OutcomeName question={question} choice={choice} />
            </OutcomeHeading>
            <OutcomeActions />
          </Outcome>
        ))}
      </div>
      <Button
        size="xs"
        variant="ghost"
        className="ms-3 w-fit font-normal text-muted-foreground"
        onClick={() => {
          const id = freshNodeId(
            "outcome",
            question.choices.map((choice) => choice.id),
          );
          actions.edit([
            WorkflowEditInput.AddChoice({
              operation: operation.id,
              question: question.id,
              choice: { id, name: id },
            }),
          ]);
        }}
      >
        <RiAddLine data-icon="inline-start" />
        Add outcome
      </Button>
    </div>
  );
}

function EveryTime() {
  const {
    state: { operation },
  } = useOperationOutcomes();
  const { actions } = useWorkingCopy();
  return (
    <div className="border-b bg-muted/30 last:border-b-0">
      <Outcome when={[]}>
        <OutcomeHeading>
          <span className="ps-1.5 text-sm text-muted-foreground">Every time</span>
          <RemoveOnHover
            label="Stop running anything every time"
            className="group-hover/row:opacity-100"
            onRemove={() =>
              actions.edit([WorkflowEditInput.RemoveTransition({ operation: operation.id, when: [] })])
            }
          />
        </OutcomeHeading>
        <OutcomeActions />
      </Outcome>
    </div>
  );
}

function Combinations() {
  const {
    state: { operation },
  } = useOperationOutcomes();
  const { actions } = useWorkingCopy();
  const combined = operation.transitions.filter(({ when }) => when.length > 1);
  if (combined.length === 0) return null;
  return (
    <div className="flex flex-col divide-y divide-border/60 border-b last:border-b-0">
      {combined.map((transition) => (
        <Outcome key={answersKey(transition.when)} when={transition.when}>
          <OutcomeHeading>
            <span className="ps-1.5">
              <ConditionBadges when={transition.when} />
            </span>
            <RemoveOnHover
              label="Remove this combination"
              className="group-hover/row:opacity-100"
              onRemove={() =>
                actions.edit([
                  WorkflowEditInput.RemoveTransition({ operation: operation.id, when: transition.when }),
                ])
              }
            />
          </OutcomeHeading>
          <OutcomeActions />
        </Outcome>
      ))}
    </div>
  );
}

function useAddRoute() {
  const {
    state: { operation },
  } = useOperationOutcomes();
  const { actions } = useWorkingCopy();
  return (when: Answers) => {
    if (transitionAt(operation, when)) return;
    actions.edit([WorkflowEditInput.AddTransition({ operation: operation.id, when })]);
  };
}

function FinalRouteChoice({ when, name }: { readonly when: Answers; readonly name: string }) {
  const addRoute = useAddRoute();
  return (
    <DropdownMenuItem label={name} className="font-mono text-xs" onClick={() => addRoute(when)}>
      {name}
    </DropdownMenuItem>
  );
}

function NestedRouteChoice({
  when,
  name,
  after,
}: {
  readonly when: Answers;
  readonly name: string;
  readonly after: number;
}) {
  const addRoute = useAddRoute();
  const atTop = when.length === 1;
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger label={name} className="font-mono text-xs">
        {name}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="min-w-48">
        {atTop ? null : (
          <>
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => addRoute(when)}>This combination</DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}
        <CombinationLevel prefix={when} after={after} />
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

function CombinationLevel({ prefix, after }: { readonly prefix: Answers; readonly after: number }) {
  const {
    state: { operation },
  } = useOperationOutcomes();
  const last = operation.questions.length - 1;
  const atTop = prefix.length === 0;
  const canJoin = (index: number) => index > after && !(atTop && index === last);
  const candidates = operation.questions
    .map((question, index) => ({ question, index }))
    .filter(({ index }) => canJoin(index));
  return candidates.map(({ question, index }, at) => (
    <DropdownMenuGroup key={question.id}>
      {at > 0 ? <DropdownMenuSeparator /> : null}
      <DropdownMenuLabel className="font-mono">{question.id}</DropdownMenuLabel>
      {question.choices.map((choice) =>
        index === last ? (
          <FinalRouteChoice
            key={choice.id}
            name={choice.name}
            when={[...prefix, { question: question.id, choice: choice.id }]}
          />
        ) : (
          <NestedRouteChoice
            key={choice.id}
            name={choice.name}
            when={[...prefix, { question: question.id, choice: choice.id }]}
            after={index}
          />
        ),
      )}
    </DropdownMenuGroup>
  ));
}

function CombinationMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button size="xs" variant="ghost" className="font-normal text-muted-foreground">
            <RiAddLine data-icon="inline-start" />
            Add combination
          </Button>
        }
      />
      <DropdownMenuContent className="w-56">
        <CombinationLevel prefix={[]} after={-1} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UncoveredNotice() {
  const {
    state: { operation },
  } = useOperationOutcomes();
  const gaps = uncovered(operation);
  if (gaps.length === 0) return null;
  return (
    <Alert>
      <RiErrorWarningLine />
      <AlertDescription className="flex flex-wrap items-center gap-1.5">
        Unhandled:
        {gaps.map((when) => (
          <ConditionBadges key={answersKey(when)} when={when} />
        ))}
      </AlertDescription>
    </Alert>
  );
}

function Footer() {
  const {
    state: { operation },
    meta: { takenIds },
  } = useOperationOutcomes();
  const { actions } = useWorkingCopy();
  return (
    <>
      <div className="flex flex-wrap items-center gap-1">
        {transitionAt(operation, []) ? null : (
          <Button
            size="xs"
            variant="ghost"
            className="font-normal text-muted-foreground"
            onClick={() =>
              actions.edit([WorkflowEditInput.AddTransition({ operation: operation.id, when: [] })])
            }
          >
            <RiAddLine data-icon="inline-start" />
            Every time
          </Button>
        )}
        <Button
          size="xs"
          variant="ghost"
          className="font-normal text-muted-foreground"
          onClick={() =>
            actions.edit([
              WorkflowEditInput.AddQuestion({
                operation: operation.id,
                question: yesOrNoQuestion(freshNodeId("question", takenIds)),
              }),
            ])
          }
        >
          <RiAddLine data-icon="inline-start" />
          Add question
        </Button>
        {namesQuestions(operation) ? <CombinationMenu /> : null}
      </div>
      <UncoveredNotice />
    </>
  );
}

const cardinalityChoices = [
  { value: "once", label: "Once" },
  { value: "each", label: "For each…" },
] as const;

function Cardinality() {
  const {
    state: { operation },
  } = useOperationOutcomes();
  const { actions } = useWorkingCopy();
  const forEach = operation.forEach;
  const noun = actions.field(
    (record) => operationIn(record, operation)?.forEach ?? "",
    (text) => [WorkflowEditInput.SetForEach({ operation: operation.id, forEach: text })],
  );
  return (
    <div className="flex items-center gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button size="xs" variant="ghost" className="font-normal text-muted-foreground" />}
        >
          {forEach === null ? "Once" : "For each"}
          <RiArrowDownSLine data-icon="inline-end" />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-40">
          <DropdownMenuGroup>
            <DropdownMenuRadioGroup
              value={forEach === null ? "once" : "each"}
              onValueChange={(value) => {
                if (value === "once" && forEach !== null) {
                  actions.edit([WorkflowEditInput.SetForEach({ operation: operation.id, forEach: null })]);
                }
                if (value === "each" && forEach === null) {
                  actions.edit([
                    WorkflowEditInput.SetForEach({ operation: operation.id, forEach: "finding" }),
                  ]);
                }
              }}
            >
              {cardinalityChoices.map((choice) => (
                <DropdownMenuRadioItem key={choice.value} value={choice.value} closeOnClick>
                  {choice.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {forEach === null ? null : (
        <BufferedInput
          value={noun.value}
          label="What the Operation finds"
          className="h-7 w-40 px-1.5 font-mono text-[13px]"
          save={noun.save}
        />
      )}
    </div>
  );
}

function List() {
  const {
    state: { operation },
  } = useOperationOutcomes();
  return (
    <div className="flex flex-col gap-2">
      <Cardinality />
      <div className="flex flex-col overflow-hidden rounded-lg border bg-background">
        {transitionAt(operation, []) ? <EveryTime /> : null}
        {operation.questions.map((question) => (
          <QuestionBlock key={question.id} question={question} />
        ))}
        <Combinations />
      </div>
      <Footer />
    </div>
  );
}

export const OperationOutcomes = { Provider, List };
