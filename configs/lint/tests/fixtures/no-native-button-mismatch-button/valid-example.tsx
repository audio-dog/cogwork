export const option = <SelectItem render={<div />} value="github" />;

export const deliberate = <SelectItem nativeButton render={<button type="button" />} value="github" />;

declare const SelectItem: (properties: {
  readonly nativeButton?: boolean;
  readonly render: React.ReactNode;
  readonly value: string;
}) => React.ReactNode;
