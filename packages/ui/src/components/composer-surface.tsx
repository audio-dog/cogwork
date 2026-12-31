import type * as React from "react";

import { cn } from "#lib/utils";

function ComposerSurface({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="composer-surface"
      className={cn(
        "relative z-10 flex w-full min-w-0 flex-col rounded-2xl border border-foreground/8 bg-card shadow-[0_1px_2px_rgb(0_0_0/5%)]",
        className,
      )}
      {...props}
    />
  );
}

export { ComposerSurface };
