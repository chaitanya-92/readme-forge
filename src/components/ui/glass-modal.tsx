import * as React from "react";

import { cn } from "@/lib/utils";

interface GlassModalProps {
  open: boolean;
  title: string;
  description?: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  onClose?: () => void;
  dismissible?: boolean;
}

export function GlassModal({
  open,
  title,
  description,
  children,
  actions,
  onClose,
  dismissible = true,
}: GlassModalProps) {
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6">
      <button
        type="button"
        aria-label="Close modal"
        className="absolute inset-0 bg-[rgba(6,6,9,0.7)] backdrop-blur-md"
        onClick={dismissible ? onClose : undefined}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "relative w-full max-w-lg overflow-hidden rounded-[28px] border border-[rgba(255,255,255,0.12)]",
          "bg-[linear-gradient(180deg,rgba(25,25,31,0.9),rgba(13,13,18,0.84))]",
          "shadow-[0_24px_80px_rgba(0,0,0,0.44)] backdrop-blur-2xl",
        )}
      >
        <div className="border-b border-[rgba(255,255,255,0.08)] px-6 py-5">
          <h3 className="text-2xl font-semibold tracking-[-0.04em] text-[var(--ink-strong)]">
            {title}
          </h3>
          {description ? (
            <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">{description}</p>
          ) : null}
        </div>

        {children ? <div className="px-6 py-5">{children}</div> : null}
        {actions ? (
          <div className="flex items-center justify-end gap-3 border-t border-[rgba(255,255,255,0.08)] px-6 py-4">
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}
