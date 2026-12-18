// PROTOTYPE — throwaway. The question drawer above the composer of the chat home layout prototype
// (wayfinder ticket #1535), after `ComposerPendingUserInputPanel.tsx` and `ComposerBanner.tsx` of
// t3code. It composes the shadcn Questionnaire inside the drawer of t3code.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { CollapsibleContent, Collapsible, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { Kbd } from "@cogwork/ui/components/kbd";
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from "@cogwork/ui/components/questionnaire";
import { ScrollArea } from "@cogwork/ui/components/scroll-area";
import { cn } from "@cogwork/ui/lib/utils";
import { useTimeoutEffect } from "@react-hookz/web";
import { RiArrowDownSLine, RiCloseLine } from "@remixicon/react";
import { type ComponentProps, type FormEvent, type ReactElement, useRef } from "react";

import { useQuestionPanelState } from "../store/layout-prototype-requests";
import { useChatSession } from "./layout-prototype-chat-context";
import type { Question, ToolCall } from "./layout-prototype-chat-tools";
import { ChatMarkdown } from "./layout-prototype-markdown";

const isAnswerText = (value: FormDataEntryValue): value is string => !(value instanceof File);

const answersOf = (questions: ReadonlyArray<Question>, form: HTMLFormElement) => {
  const data = new FormData(form);
  return Object.fromEntries(
    questions.map((question) => [
      question.id,
      data
        .getAll(question.id)
        .filter(isAnswerText)
        .map((value) => value.trim())
        .filter((value) => value !== ""),
    ]),
  );
};

const isTypingTarget = (target: EventTarget | null) => {
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  if (target instanceof HTMLInputElement)
    return !["button", "checkbox", "radio", "reset", "submit"].includes(target.type);
  return target instanceof HTMLElement && target.isContentEditable;
};

const overlaySelector =
  '[role="dialog"], [aria-modal="true"], [role="menu"], [role="combobox"], [data-slot="popover-content"], [data-slot="dropdown-menu-content"]';

/**
 * The digits 1-9 pick an option of the question that shows, wherever the focus is, unless the
 * person types in a field or works in an overlay. A folded panel takes no digits.
 */
function listenForOptionShortcuts(drawer: HTMLElement | null) {
  if (!drawer) return;
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (isTypingTarget(event.target)) return;
    if (event.target instanceof Element && event.target.closest(overlaySelector)) return;
    const digit = Number.parseInt(event.key, 10);
    if (Number.isNaN(digit) || digit < 1 || digit > 9) return;
    const item = drawer.querySelector<HTMLElement>('[data-slot="questionnaire-item"][data-active]');
    if (!item?.checkVisibility()) return;
    const option = item.querySelectorAll<HTMLInputElement>('[data-slot="questionnaire-choice-input"]')[
      digit - 1
    ];
    if (!option || option.disabled) return;
    event.preventDefault();
    if (event.repeat) return;
    option.click();
  };
  document.addEventListener("keydown", onKeyDown);
  return () => document.removeEventListener("keydown", onKeyDown);
}

function QuestionOptionLabel({ question, index }: { question: Question; index: number }) {
  const option = question.options[index];
  if (!option) return null;
  return (
    <span className="flex min-w-0 items-start gap-2">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-medium">{option.label}</span>
        {option.description && option.description !== option.label && (
          <QuestionnaireChoiceDescription className="text-xs">
            {option.description}
          </QuestionnaireChoiceDescription>
        )}
      </span>
      {index < 9 && <Kbd>{index + 1}</Kbd>}
    </span>
  );
}

function QuestionItem({ question, onChoose }: { question: Question; onChoose: () => void }) {
  return (
    <QuestionnaireItem name={question.id} required multiple={question.multiple === true} className="gap-2">
      <QuestionnaireTitle className="sr-only">{question.header}</QuestionnaireTitle>
      <QuestionnaireDescription render={<div />} className="pt-0.5 text-foreground/85">
        <ChatMarkdown text={question.question} />
      </QuestionnaireDescription>
      <QuestionnaireChoices>
        {question.options.map((option, index) => (
          <div key={option.label} className="flex min-w-0 flex-col">
            <QuestionnaireChoice
              value={option.label}
              onChange={(event) => {
                if (!question.multiple && event.currentTarget.checked) onChoose();
              }}
            >
              <QuestionOptionLabel question={question} index={index} />
            </QuestionnaireChoice>
            {option.preview && (
              <div className="ps-9 pe-2 pt-1 pb-1.5 text-xs text-muted-foreground">
                <ChatMarkdown text={option.preview} />
              </div>
            )}
          </div>
        ))}
        {question.allowCustom && (
          <QuestionnaireInput aria-label="Your own answer" placeholder="Type your own answer" />
        )}
      </QuestionnaireChoices>
    </QuestionnaireItem>
  );
}

type NavigationRender = Extract<
  NonNullable<ComponentProps<typeof QuestionnaireNext>["render"]>,
  (...args: never[]) => ReactElement | null
>;

/** As the primary action of t3code, Next and Submit wait until the question that shows has an answer. */
const disabledUntilAnswered: NavigationRender = (props, state) => (
  <button {...props} disabled={state.status === "unanswered"} />
);

/** `ComposerBanner.Root` attached above the composer. The dock above the composer stacks it. */
function ComposerDrawer({ children, ...props }: Omit<ComponentProps<"div">, "className">) {
  return (
    <div data-slot="composer-banner-attachment">
      <div
        {...props}
        data-slot="composer-banner"
        className="relative min-w-0 rounded-t-2xl border border-b-0 border-border bg-card px-1 pt-1 pb-[calc(1rem+1px+0.25rem)] text-xs/4"
      >
        {children}
      </div>
    </div>
  );
}

export function QuestionDrawer({ request }: { request: ToolCall<"ask_user"> }) {
  const { actions } = useChatSession();
  const { questions, dismissible } = request.input;
  const panel = useQuestionPanelState(request.id, questions[0]?.id ?? "");
  const formRef = useRef<HTMLFormElement>(null);
  const index = Math.max(
    0,
    questions.findIndex((question) => question.id === panel.activeQuestionId),
  );
  const activeQuestion = questions[index];

  function finishAdvance() {
    const from = panel.advancingFrom;
    panel.stopAdvance();
    if (from !== activeQuestion?.id) return;
    const next = questions[index + 1];
    if (next) panel.showQuestion(next.id);
    else formRef.current?.requestSubmit();
  }
  useTimeoutEffect(finishAdvance, panel.advancingFrom === null ? undefined : 200);

  if (!activeQuestion) return null;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    actions.answerQuestion(request.id, { answers: answersOf(questions, event.currentTarget) });
  };
  const dismiss = () => actions.answerQuestion(request.id, { answers: {}, dismissed: true });
  const items = questions.map((question) => ({
    name: question.id,
    required: true,
    choices: question.options.map((option) => ({ value: option.label })),
  }));
  const toggleTitle = panel.collapsed
    ? "Show the question and its options"
    : "Hide the question and its options";

  return (
    <ComposerDrawer ref={listenForOptionShortcuts} data-chat-composer-top-drawer="">
      <Questionnaire
        ref={formRef}
        items={items}
        item={activeQuestion.id}
        onItemChange={panel.showQuestion}
        onSubmit={submit}
        className="gap-0"
      >
        <Collapsible open={!panel.collapsed} onOpenChange={(open) => panel.setCollapsed(!open)}>
          <div className="relative flex min-h-7 w-full min-w-0 items-center gap-1 rounded-xl px-4 py-1.5 hover:bg-foreground/5">
            <CollapsibleTrigger
              aria-label={toggleTitle}
              title={toggleTitle}
              className="absolute inset-0 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            />
            <span className="pointer-events-none flex min-w-0 flex-1 items-center gap-1">
              <span
                className={cn(
                  "min-w-0 text-muted-foreground",
                  panel.collapsed && "max-w-1/2 truncate",
                  !panel.collapsed && "wrap-anywhere",
                )}
              >
                {activeQuestion.header}
              </span>
              {panel.collapsed && (
                <>
                  <span aria-hidden className="inline-block flex-none text-muted-foreground/40">
                    ·
                  </span>
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">
                    {activeQuestion.question}
                  </span>
                </>
              )}
            </span>
            <span className="relative flex flex-none items-center">
              {questions.length > 1 && (
                <QuestionnaireProgress className="pointer-events-none inline-flex min-w-7 justify-center">
                  {index + 1}/{questions.length}
                </QuestionnaireProgress>
              )}
              <span aria-hidden className="pointer-events-none flex size-6 items-center justify-center">
                <RiArrowDownSLine className={cn("size-3.5", panel.collapsed && "rotate-180")} />
              </span>
              {dismissible && (
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label="Dismiss question without answering"
                  title="Dismiss question without answering"
                  className="rounded-se-xl"
                  onClick={dismiss}
                >
                  <RiCloseLine />
                </Button>
              )}
            </span>
          </div>
          <CollapsibleContent keepMounted>
            <ScrollArea className="max-h-[min(24rem,40dvh)]">
              <div className="flex min-w-0 flex-col gap-2 ps-5.5 pe-4 pb-1 wrap-anywhere">
                {questions.map((question) => (
                  <QuestionItem
                    key={question.id}
                    question={question}
                    onChoose={() => panel.startAdvance(question.id)}
                  />
                ))}
                <QuestionnaireActions className="min-h-0 sm:min-h-0">
                  <QuestionnairePrevious size="sm">Previous</QuestionnairePrevious>
                  <QuestionnaireNext size="sm" render={disabledUntilAnswered}>
                    Next question
                  </QuestionnaireNext>
                  <QuestionnaireSubmit size="sm" render={disabledUntilAnswered}>
                    {index > 0 ? "Submit answers" : "Submit answer"}
                  </QuestionnaireSubmit>
                </QuestionnaireActions>
              </div>
            </ScrollArea>
          </CollapsibleContent>
        </Collapsible>
      </Questionnaire>
    </ComposerDrawer>
  );
}
