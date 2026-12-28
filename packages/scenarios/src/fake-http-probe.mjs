import { Readable } from "node:stream";

/**
 * Sends a request to a fake host in this process, with no proxy.
 *
 * @param {import("node:http").RequestListener} handle
 * @param {{ method?: string, path: string, authorization: string, body?: unknown }} request
 * @returns {Promise<{ status: number, body: any }>}
 */
export const askHost = async (handle, { method = "GET", path, authorization, body }) => {
  const chunks = body === undefined ? [] : [Buffer.from(JSON.stringify(body))];
  const request = Object.assign(Readable.from(chunks), { method, url: path, headers: { authorization } });
  const head = Promise.withResolvers();
  const text = Promise.withResolvers();
  await handle(request, { writeHead: head.resolve, end: text.resolve });
  return { status: await head.promise, body: JSON.parse(await text.promise) };
};
