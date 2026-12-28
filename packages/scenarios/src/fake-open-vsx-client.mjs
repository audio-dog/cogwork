import { once } from "node:events";
import http from "node:http";

const startServer = async (listener) => {
  const server = http.createServer(listener).listen(0, "127.0.0.1");
  await once(server, "listening");
  return server;
};

/**
 * @typedef {object} HostAnswer
 * @property {number} status
 * @property {string} [location]
 * @property {string} [length]
 * @property {Buffer<ArrayBuffer>} body
 */

/** @param {HostAnswer} answer */
export const jsonOf = ({ body }) => JSON.parse(body.toString("utf8"));

/** @param {Record<string, http.RequestListener>} hosts */
export const startHosts = async (hosts) => {
  const servers = Object.fromEntries(
    await Promise.all(
      Object.entries(hosts).map(async ([host, listener]) => [host, await startServer(listener)]),
    ),
  );
  return {
    /**
     * @param {string} url
     * @param {string} [method]
     * @returns {Promise<HostAnswer>}
     */
    ask: async (url, method = "GET") => {
      const { host, pathname, search } = new URL(url);
      const { address, port } = servers[host].address();
      const path = `${pathname}${search}`;
      // The shared agent of Node can obey `HTTP_PROXY`, and then the request goes to the real host.
      const options = { agent: false, host: address, port, method, path, headers: { host } };
      const request = http.request(options).end();
      const [response] = await once(request, "response");
      return {
        status: response.statusCode,
        location: response.headers.location,
        length: response.headers["content-length"],
        body: Buffer.concat(await Array.fromAsync(response)),
      };
    },
    close: () =>
      Object.values(servers).forEach((server) => {
        server.close();
        server.closeAllConnections();
      }),
  };
};
