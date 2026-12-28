/** @param {number} id */
export const isRunning = (id) => {
  try {
    return process.kill(id, 0);
  } catch {
    return false;
  }
};
