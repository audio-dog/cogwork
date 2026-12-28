import type { Cogwork } from "./start-cogwork.mjs";

const githubConnection = {
  establishment: {
    system: "github" as const,
    source: { _tag: "Env" as const, name: "GITHUB_TOKEN" },
  },
};

export const registrationOf = (checkoutPath: string) => ({
  registration: {
    displayName: "example",
    checkoutPath,
    issueTracker: { type: "github", connectionId: "github/cogwork-scenario" },
  },
});

/** Registers the repository of the fake GitHub as the Workspace `example`. */
export const registerWorkspace = ({ send, github }: Cogwork) =>
  send("EstablishConnection", githubConnection).then(() =>
    send("RegisterWorkspace", registrationOf(github.checkout)),
  );
