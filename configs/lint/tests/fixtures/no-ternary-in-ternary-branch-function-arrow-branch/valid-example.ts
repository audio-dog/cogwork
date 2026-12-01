declare const enabled: boolean;
declare const strict: boolean;

const strictLimit = () => (strict ? 1 : 2);

export const limit = enabled ? strictLimit : () => 3;
