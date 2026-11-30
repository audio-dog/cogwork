export const option = <SelectItem render={<button type="button" />} value="github" />;

declare const SelectItem: (properties: {
  readonly render: React.ReactNode;
  readonly value: string;
}) => React.ReactNode;
