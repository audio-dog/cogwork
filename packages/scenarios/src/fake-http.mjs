/**
 * @param {import("node:http").ServerResponse} response
 * @param {number} status
 * @param {unknown} body
 */
export const json = (response, status, body) => {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
};

/**
 * @param {import("node:http").ServerResponse} response
 * @param {number} status
 * @param {string} body
 */
export const plainText = (response, status, body) => {
  response.writeHead(status, { "content-type": "text/plain" });
  response.end(body);
};

/** @param {import("node:http").IncomingMessage} request */
export const readBody = async (request) => {
  const text = Buffer.concat(await Array.fromAsync(request)).toString("utf8");
  return text === "" ? {} : JSON.parse(text);
};
