import * as Effect from "effect/Effect";

const notModified = 304;

export type ProviderResponder = (request: Request, body: string) => Response;

export interface RoundTrip {
  readonly url: string;
  readonly body: string;
}

export const countingFetch = (respond: ProviderResponder) => {
  const sent: Array<RoundTrip & { readonly status: number }> = [];
  const answer = (request: Request, body: string) => {
    const response = respond(request, body);
    sent.push({ url: request.url, body, status: response.status });
    return response;
  };
  const fetch: typeof globalThis.fetch = (input, init) => {
    const request = new Request(input, init);
    return request.text().then((body) => answer(request, body));
  };
  return {
    fetch,
    counted: Effect.sync(() => sent.filter(({ status }) => status !== notModified).length),
    roundTrips: Effect.sync((): ReadonlyArray<RoundTrip> => [...sent]),
  };
};
