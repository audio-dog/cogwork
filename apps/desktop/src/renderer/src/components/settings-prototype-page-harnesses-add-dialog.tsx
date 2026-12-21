// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@cogwork/ui/components/dialog";
import { Input } from "@cogwork/ui/components/input";
import { RadioGroup, RadioGroupItem } from "@cogwork/ui/components/radio-group";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtom } from "@effect/atom-react";
import { RiCheckLine } from "@remixicon/react";
import * as Atom from "effect/reactivity/Atom";
import { type ComponentType, createContext, use, useId } from "react";

import { SettingsGroup, SettingsRow } from "./settings-prototype-layout";
import {
  defaultAccountLabel,
  type HarnessAccount,
  newAccount,
} from "./settings-prototype-page-harnesses-accounts";
import { AccentColorPicker } from "./settings-prototype-page-harnesses-color";
import { type HarnessId, harnessOf, harnesses } from "./settings-prototype-page-harnesses-data";
import { AccountIcon } from "./settings-prototype-page-harnesses-list";
import { ConfigFieldRows } from "./settings-prototype-page-harnesses-runtime";
import { AccountSignInRow } from "./settings-prototype-page-harnesses-sign-in";
import { useHarnessAccounts } from "./settings-prototype-page-harnesses-state";

const wizardSteps = ["Harness", "Identity", "Config"] as const;

interface AddAccountContextValue {
  readonly state: {
    readonly step: number;
    readonly harnessId: HarnessId;
    readonly label: string;
    readonly accentColor: string | null;
    readonly config: Readonly<Record<string, string>>;
    readonly apiKey: string;
  };
  readonly actions: {
    readonly setStep: (step: number) => void;
    readonly selectHarness: (harnessId: HarnessId) => void;
    readonly setLabel: (label: string) => void;
    readonly setAccentColor: (accentColor: string | null) => void;
    readonly setConfig: (config: Readonly<Record<string, string>>) => void;
    readonly setApiKey: (apiKey: string) => void;
    readonly create: (then: "sign-in" | "close") => void;
    readonly close: () => void;
  };
}

const AddAccountContext = createContext<AddAccountContextValue | null>(null);

function useAddAccount() {
  const value = use(AddAccountContext);
  if (!value) throw new Error("useAddAccount needs the Add account dialog");
  return value;
}

const stepMarkTones: ReadonlyArray<{
  readonly applies: (index: number, step: number) => boolean;
  readonly className: string;
}> = [
  { applies: (index, step) => index < step, className: "bg-primary text-primary-foreground ring-primary" },
  { applies: (index, step) => index === step, className: "bg-primary/10 text-primary ring-primary/30" },
  {
    applies: () => true,
    className: "bg-card text-muted-foreground ring-black/10 dark:bg-white/5 dark:ring-white/10",
  },
];

function WizardSteps() {
  const { state, actions } = useAddAccount();
  return (
    <ol
      className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-background p-1 ring-1 ring-black/5 dark:bg-white/4 dark:ring-white/5"
      aria-label="Setup progress"
    >
      {wizardSteps.map((step, index) => (
        <li key={step} className="min-w-0">
          <button
            type="button"
            className={cn(
              "flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left outline-none hover:bg-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset max-sm:justify-center max-sm:px-2",
              index === state.step &&
                "bg-card text-foreground shadow-xs ring-1 ring-black/5 ring-inset dark:shadow-none dark:ring-white/5",
            )}
            aria-current={index === state.step ? "step" : undefined}
            aria-label={`${step}, step ${index + 1}`}
            onClick={() => actions.setStep(index)}
          >
            <span
              aria-hidden
              className={cn(
                "grid size-5 shrink-0 place-items-center rounded-full text-sm font-medium ring-1",
                stepMarkTones.find((tone) => tone.applies(index, state.step))?.className,
              )}
            >
              {index < state.step ? <RiCheckLine className="size-4 shrink-0" /> : index + 1}
            </span>
            <span
              className={cn(
                "min-w-0 truncate text-sm font-medium max-sm:hidden",
                index === state.step ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {step}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function HarnessStep() {
  const { state, actions } = useAddAccount();
  return (
    <div className="grid gap-2">
      <div id="add-account-harness-label" className="text-sm font-medium text-foreground">
        Harness
      </div>
      <RadioGroup
        aria-labelledby="add-account-harness-label"
        value={state.harnessId}
        onValueChange={(next) => {
          const harness = harnesses.find((candidate) => candidate.id === next);
          if (harness) actions.selectHarness(harness.id);
        }}
        className="grid grid-cols-1 sm:grid-cols-2"
      >
        {harnesses.map((harness) => (
          <label
            key={harness.id}
            className="relative flex cursor-pointer items-center gap-3 rounded-lg bg-card px-3 py-3 text-left text-muted-foreground ring-1 ring-black/5 hover:bg-muted has-data-checked:bg-primary/8 has-data-checked:text-foreground has-data-checked:ring-2 has-data-checked:ring-primary has-data-checked:ring-inset dark:bg-white/3 dark:ring-white/5 dark:has-data-checked:bg-primary/15"
          >
            <AccountIcon account={{ harness: harness.id, accentColor: null }} />
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
              {harness.label}
            </span>
            <RadioGroupItem value={harness.id} />
          </label>
        ))}
      </RadioGroup>
    </div>
  );
}

function IdentityStep() {
  const { state, actions } = useAddAccount();
  return (
    <SettingsGroup>
      <SettingsRow
        title={<label htmlFor="add-account-label">Label</label>}
        description="Shown in the account list."
        control={
          <Input
            id="add-account-label"
            className="h-7 w-full @min-[32rem]/settings-row:w-56"
            placeholder="e.g. Work"
            value={state.label}
            onChange={(event) => actions.setLabel(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") actions.setStep(2);
            }}
          />
        }
      />
      <SettingsRow
        title="Accent color"
        description="Optional marker shown in the picker."
        control={
          <AccentColorPicker
            displayName={state.label || harnessOf(state.harnessId).label}
            value={state.accentColor}
            onCommit={actions.setAccentColor}
          />
        }
      />
    </SettingsGroup>
  );
}

function CliConfigStep() {
  const { state, actions } = useAddAccount();
  return (
    <SettingsGroup>
      <ConfigFieldRows
        fields={harnessOf(state.harnessId).configFields.filter((field) => field.inAddDialog)}
        config={state.config}
        idPrefix={`add-account-${state.harnessId}`}
        placeholders={{}}
        onChange={actions.setConfig}
      />
    </SettingsGroup>
  );
}

function CursorConfigStep() {
  const { state, actions } = useAddAccount();
  return (
    <SettingsGroup>
      <SettingsRow
        title={<label htmlFor="add-account-api-key">Cursor API key</label>}
        description="Optional. Overrides browser sign-in for this account."
        control={
          <Input
            id="add-account-api-key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            className="h-7 w-full @min-[32rem]/settings-row:w-56"
            placeholder="Paste API key"
            value={state.apiKey}
            onChange={(event) => actions.setApiKey(event.target.value)}
          />
        }
      />
    </SettingsGroup>
  );
}

const configSteps: Readonly<Record<HarnessId, ComponentType>> = {
  codex: CliConfigStep,
  claude: CliConfigStep,
  cursor: CursorConfigStep,
};

function ConfigStep() {
  const { state } = useAddAccount();
  const HarnessConfigStep = configSteps[state.harnessId];
  return <HarnessConfigStep />;
}

function NextButton() {
  const { state, actions } = useAddAccount();
  return (
    <Button size="sm" onClick={() => actions.setStep(state.step + 1)}>
      Next
    </Button>
  );
}

function CodexStartButtons() {
  const { actions } = useAddAccount();
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => actions.setStep(1)}>
        Configure manually
      </Button>
      <Button size="sm" onClick={() => actions.create("sign-in")}>
        Sign in to Codex
      </Button>
    </>
  );
}

const harnessStepButtons: Readonly<Record<HarnessId, ComponentType>> = {
  codex: CodexStartButtons,
  claude: NextButton,
  cursor: NextButton,
};

function HarnessStepButtons() {
  const { state, actions } = useAddAccount();
  const StartButtons = harnessStepButtons[state.harnessId];
  return (
    <>
      <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={actions.close}>
        Cancel
      </Button>
      <StartButtons />
    </>
  );
}

function BackButton() {
  const { state, actions } = useAddAccount();
  return (
    <Button variant="outline" size="sm" onClick={() => actions.setStep(state.step - 1)}>
      Back
    </Button>
  );
}

function IdentityStepButtons() {
  return (
    <>
      <BackButton />
      <NextButton />
    </>
  );
}

function ConfigStepButtons() {
  const { state, actions } = useAddAccount();
  const signsInNext = state.harnessId === "cursor" && state.apiKey.trim() === "";
  return (
    <>
      <BackButton />
      <Button size="sm" onClick={() => actions.create(signsInNext ? "sign-in" : "close")}>
        Add account
      </Button>
    </>
  );
}

const stepPanels: ReadonlyArray<ComponentType> = [HarnessStep, IdentityStep, ConfigStep];
const stepButtons: ReadonlyArray<ComponentType> = [
  HarnessStepButtons,
  IdentityStepButtons,
  ConfigStepButtons,
];

function WizardStepBody() {
  const { state } = useAddAccount();
  const Panel = stepPanels[state.step] ?? HarnessStep;
  const Buttons = stepButtons[state.step] ?? HarnessStepButtons;
  return (
    <>
      <div className="-mx-4 bg-background/80 px-6 py-5 ring-1 ring-black/5 dark:bg-white/2 dark:ring-white/5">
        <Panel />
      </div>
      <DialogFooter>
        <Buttons />
      </DialogFooter>
    </>
  );
}

function SignInStep({ accountId }: { accountId: string }) {
  const { state } = useHarnessAccounts();
  const { actions } = useAddAccount();
  const account = state.accounts.find((candidate) => candidate.id === accountId);
  return account ? (
    <>
      <div className="-mx-4 bg-background/80 px-6 py-5 ring-1 ring-black/5 dark:bg-white/2 dark:ring-white/5">
        <SettingsGroup>
          <AccountSignInRow account={account} />
        </SettingsGroup>
      </div>
      <DialogFooter>
        <Button size="sm" disabled={account.signInPhase === "waiting"} onClick={actions.close}>
          {account.signedIn ? "Done" : "Skip for now"}
        </Button>
      </DialogFooter>
    </>
  ) : null;
}

const wizardStepAtom = Atom.family((_instance: string) => Atom.make(0));
const wizardHarnessIdAtom = Atom.family((_instance: string) => Atom.make<HarnessId>("codex"));
const wizardTypedLabelAtom = Atom.family((_instance: string) => Atom.make<string | null>(null));
const wizardAccentColorAtom = Atom.family((_instance: string) => Atom.make<string | null>(null));
const wizardConfigAtom = Atom.family((_instance: string) => Atom.make<HarnessAccount["config"]>({}));
const wizardApiKeyAtom = Atom.family((_instance: string) => Atom.make(""));
const wizardCreatedIdAtom = Atom.family((_instance: string) => Atom.make<string | null>(null));

function AddAccountWizard() {
  const { state: accountsState, actions: accountsActions } = useHarnessAccounts();
  const instance = useId();
  const [step, setStep] = useAtom(wizardStepAtom(instance));
  const [harnessId, setHarnessId] = useAtom(wizardHarnessIdAtom(instance));
  const [typedLabel, setLabel] = useAtom(wizardTypedLabelAtom(instance));
  const [accentColor, setAccentColor] = useAtom(wizardAccentColorAtom(instance));
  const [config, setConfig] = useAtom(wizardConfigAtom(instance));
  const [apiKey, setApiKey] = useAtom(wizardApiKeyAtom(instance));
  const [createdId, setCreatedId] = useAtom(wizardCreatedIdAtom(instance));
  const label = typedLabel ?? defaultAccountLabel(harnessId, accountsState.accounts);
  const close = () => accountsActions.setAddDialogOpen(false);
  const value: AddAccountContextValue = {
    state: { step, harnessId, label, accentColor, config, apiKey },
    actions: {
      setStep: (next) => setStep(Math.max(0, Math.min(wizardSteps.length - 1, next))),
      selectHarness: (next) => {
        setHarnessId(next);
        setConfig({});
        setApiKey("");
      },
      setLabel,
      setAccentColor,
      setConfig,
      setApiKey,
      close,
      create: (then) => {
        const account = newAccount({
          harness: harnessId,
          label: label.trim() || defaultAccountLabel(harnessId, accountsState.accounts),
          accentColor,
          config,
          apiKeySaved: apiKey.trim() !== "",
          accounts: accountsState.accounts,
        });
        accountsActions.add(account);
        if (then === "sign-in") {
          setCreatedId(account.id);
          return;
        }
        close();
      },
    },
  };
  return (
    <AddAccountContext value={value}>
      <DialogHeader>
        <DialogTitle>Add account</DialogTitle>
        <DialogDescription>Add an account of a Harness.</DialogDescription>
        {createdId === null ? <WizardSteps /> : null}
      </DialogHeader>
      {createdId === null ? <WizardStepBody /> : <SignInStep accountId={createdId} />}
    </AddAccountContext>
  );
}

export function AddAccountDialog() {
  const { state, actions } = useHarnessAccounts();
  return (
    <Dialog open={state.isAddDialogOpen} onOpenChange={actions.setAddDialogOpen}>
      <DialogContent className="sm:max-w-3xl">
        <AddAccountWizard />
      </DialogContent>
    </Dialog>
  );
}
