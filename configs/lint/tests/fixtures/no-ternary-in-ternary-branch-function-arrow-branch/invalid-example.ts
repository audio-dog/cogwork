declare const enabled: boolean;
declare const strict: boolean;

export const limit = enabled ? () => (strict ? 1 : 2) : () => 3;
