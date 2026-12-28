import { Readable } from "node:stream";

/**
 * Sends a request to a fake host in this process, with no proxy. The body of an answer that is not JSON is its text.
 *
 * @param {import("node:http").RequestListener} handle
 * @param {{ method?: string, path: string, authorization: string, body?: unknown }} request
 * @returns {Promise<{ status: number, body: any }>}
 */
export const askHost = async (handle, { method = "GET", path, authorization, body: sent }) => {
  const chunks = sent === undefined ? [] : [Buffer.from(JSON.stringify(sent))];
  const request = Object.assign(Readable.from(chunks), { method, url: path, headers: { authorization } });
  const head = Promise.withResolvers();
  const text = Promise.withResolvers();
  await handle(request, {
    writeHead: (status, headers) => head.resolve({ status, type: headers["content-type"] }),
    end: text.resolve,
  });
  const { status, type } = await head.promise;
  const body = await text.promise;
  return { status, body: type === "text/plain" ? body : JSON.parse(body) };
};
