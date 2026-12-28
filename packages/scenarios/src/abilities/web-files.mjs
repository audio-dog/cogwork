import { ability } from "../ability.mjs";
import { webFileAddress } from "../fake-network.mjs";

/** @typedef {import("../fake-network.mjs").WebFile} WebFile */

/**
 * The proxy of the instance answers the address of a file, for a request of the window and for a request of the
 * daemon, also after a new start of the app and in a live run.
 *   - It answers `GET` with the bytes and `HEAD` with the headers only: the status 200, the type and the length, and
 *     no other header. So a script of the page cannot read a file of a different origin, and an image can show it.
 *   - It refuses each other method, and each other address of the host, with the status 403. `refused` of
 *     `network.json` then has `<method> <address>`.
 *   - For the price list of the page Usage, give the text in the form of the list that Cogwork reads, with only the
 *     models of the Scenario. With no such file, Cogwork gets no price list.
 *
 * @typedef {object} WebFileVerbs
 * @property {(file: WebFile) => Promise<void>} webFile Puts a file at an `https:` address:
 *   `cogwork.webFile({ url: "https://images.example.com/cat.png", type: "image/png", body: bytes })`. It ends when
 *   the proxy has the file. A second call with the same address replaces the file. It rejects for an address that is
 *   not `https:` or that has a port, for a host with a fake of its own (`api.github.com`), and in a live run for a
 *   host of the model.
 */

/**
 * @typedef {object} WebFilesOptions
 * @property {ReadonlyArray<WebFile>} [webFiles] The files that are there before the app starts, with the rules of
 *   `cogwork.webFile`. A file that is not permitted stops the start with an error.
 */

const started = new WeakSet();

const namingOption = (error) => {
  throw new Error(`The option \`webFiles\` is wrong. ${error.message}`, { cause: error });
};

export default ability({
  prepare: async ({ hosts }, { webFiles = [], live }) => {
    for (const file of webFiles) {
      try {
        webFileAddress(file, { hosts, realHosts: live?.hosts });
      } catch (error) {
        namingOption(error);
      }
    }
  },
  onStart: async (_app, { instance, options: { webFiles = [] } }) => {
    if (started.has(instance)) return;
    started.add(instance);
    // An ability after this one can add a host in `prepare`, so the proxy checks each file again.
    for (const file of webFiles) await instance.network.webFile(file).catch(namingOption);
  },
  verbs: ({ instance }) => ({ webFile: instance.network.webFile }),
});
