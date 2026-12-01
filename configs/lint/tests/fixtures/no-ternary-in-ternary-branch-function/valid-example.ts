declare const enabled: boolean;
declare const items: number[];

const absolute = (item: number) => (item > 0 ? item : -item);

export const signed = enabled ? items.map(absolute) : [];

export const hasLarge = items.some((item) => (item < 0 ? -item : item) > 10) ? "large" : "small";
