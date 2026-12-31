import { ComposerSurface } from "@cogwork/ui/components/composer-surface";
import { cn } from "@cogwork/ui/lib/utils";
import type { ReactNode } from "react";

interface ComposerCardPlaces {
  above?: ReactNode;
  top?: ReactNode;
  textField?: ReactNode;
  paperclip?: ReactNode;
  modelButton?: ReactNode;
  permissionChip?: ReactNode;
  primaryButton?: ReactNode;
  workspaceControl?: ReactNode;
  branchControl?: ReactNode;
  permissionControl?: ReactNode;
}

export function ComposerCard({
  above,
  top,
  textField,
  paperclip,
  modelButton,
  permissionChip,
  primaryButton,
  workspaceControl,
  branchControl,
  permissionControl,
}: ComposerCardPlaces) {
  const turnSettings = modelButton || permissionChip;
  const footerRight = turnSettings || primaryButton;
  const footer = paperclip || footerRight;
  const belowRight = branchControl || permissionControl;
  const below = workspaceControl || belowRight;

  return (
    <div>
      <div className="relative">
        {above}
        <ComposerSurface>
          {top && <div className="flex flex-col gap-3 px-4 pt-4 text-sm">{top}</div>}
          {textField && <div className={cn("px-4 pb-2", top ? "pt-1" : "pt-4")}>{textField}</div>}
          {footer && (
            <div className="flex items-center gap-2 px-2 pb-2">
              {paperclip}
              {footerRight && (
                <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
                  {turnSettings && (
                    <div className="flex min-w-0 items-center gap-0.5">
                      {modelButton}
                      {permissionChip}
                    </div>
                  )}
                  {primaryButton}
                </div>
              )}
            </div>
          )}
        </ComposerSurface>
      </div>
      {below && (
        <div className="flex items-center gap-2 px-2 pt-2 text-muted-foreground">
          {workspaceControl}
          {belowRight && (
            <div className="ml-auto flex items-center gap-1">
              {branchControl}
              {permissionControl}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
