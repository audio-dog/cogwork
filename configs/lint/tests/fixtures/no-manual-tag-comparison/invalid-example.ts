type Event = { readonly _tag: "A" } | { readonly _tag: "B" };

export const isPlainA = (event: Event) => event._tag === "A";

export const isOptionalA = (event: Event | undefined) => event?._tag === "A";

export const isOptionalNotA = (event: Event | undefined) => "A" !== event?._tag;

export const optionalLabel = (event: Event | undefined) => {
  switch (event?._tag) {
    case "A":
      return "a";
    default:
      return "other";
  }
};
