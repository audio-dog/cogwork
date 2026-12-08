import * as Effect from "effect/Effect";

const notModified = 304;

export type ProviderResponder = (request: Request, body: string) => Response;

export const countingFetch = (respond: ProviderResponder) => {
  const sent = { counted: 0 };
  const counted = (response: Response) => {
    sent.counted += response.status === notModified ? 0 : 1;
    return response;
  };
  const fetch: typeof globalThis.fetch = (input, init) => {
    const request = new Request(input, init);
    return request.text().then((body) => counted(respond(request, body)));
  };
  return { fetch, counted: Effect.sync(() => sent.counted) };
};
