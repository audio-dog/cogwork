declare const enabled: boolean;
declare const items: number[];

export const signed = enabled ? items.map((item) => (item > 0 ? item : -item)) : [];
