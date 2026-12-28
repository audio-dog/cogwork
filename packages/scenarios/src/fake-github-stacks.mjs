import { onRepository } from "./fake-github-repository.mjs";

export const makeStacks = () => {
  const stacks = [];
  const stackOf = (number) => stacks.find(({ pulls }) => pulls.includes(number));

  const requireTop = (number) => {
    const stack = stackOf(number);
    if (stack !== undefined && stack.pulls.at(-1) !== number)
      throw new Error(`Pull request #${number} is not the top of stack ${stack.number}`);
  };
  const place = (number, below) => {
    const stack = stackOf(below);
    if (stack === undefined) {
      stacks.push({ number: stacks.length + 1, pulls: [below, number] });
      return;
    }
    stack.pulls.push(number);
  };
  const positionJson = (number) => {
    const stack = stackOf(number);
    if (stack === undefined) return null;
    return { number: stack.number, position: stack.pulls.indexOf(number) + 1, size: stack.pulls.length };
  };
  const stackJson = (number) => {
    const stack = stacks[number - 1];
    if (stack === undefined) throw new Error(`The fake GitHub has no stack ${number}`);
    return { number: stack.number, pull_requests: stack.pulls.map((pull) => ({ number: pull })) };
  };

  const routes = [
    {
      method: "GET",
      pattern: onRepository(/\/stacks\/(\d+)/),
      answer: (_url, _body, number) => stackJson(Number(number)),
    },
  ];

  return { requireTop, place, positionJson, routes };
};
