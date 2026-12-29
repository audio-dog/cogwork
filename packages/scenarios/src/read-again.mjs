import { Effect } from "effect";

const isLostAnswer = (error) => String(error).includes("Resulting promise was garbage collected");

/**
 * A garbage collection of the main process can drop the answer of an `evaluate` of Playwright after its function ran.
 * So give this only a function that changes nothing: it can run again.
 *
 * @template A
 * @param {() => Promise<A>} read
 * @returns {Promise<A>}
 */
export const readAgainWhenLost = (read) =>
  Effect.tryPromise({ try: () => read(), catch: (error) => error }).pipe(
    Effect.retry({ while: isLostAnswer, times: 10 }),
    Effect.runPromise,
  );
