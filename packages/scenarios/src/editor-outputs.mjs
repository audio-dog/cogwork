// t3code finds Zed and the file manager of Linux by these outputs.
const outputs = new Map([
  ["--version", "Zed 1.0.0"],
  ["query default inode/directory", "org.gnome.Nautilus.desktop"],
]);

/** @param {ReadonlyArray<string>} args */
export default (args) => {
  const output = outputs.get(args.join(" "));
  if (output !== undefined) console.log(output);
};
