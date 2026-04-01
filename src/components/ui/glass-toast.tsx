import * as React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

import { cn } from "@/lib/utils";

export type GlassToastTone = "success" | "error" | "info";

export interface GlassToastItem {
  id: string;
  title: string;
  description?: string;
  tone: GlassToastTone;
}

const toneStyles: Record<GlassToastTone, { icon: React.ReactNode; className: string }> = {
  success: {
    icon: <CheckCircle2 className="h-5 w-5" />,
    className:
      "border-[rgba(255,138,61,0.24)] bg-[linear-gradient(180deg,rgba(39,26,17,0.82),rgba(16,12,10,0.82))] text-[#ffd2b0]",
  },
  error: {
    icon: <AlertCircle className="h-5 w-5" />,
    className:
      "border-[rgba(255,106,26,0.24)] bg-[linear-gradient(180deg,rgba(45,24,16,0.84),rgba(20,12,10,0.82))] text-[#ffc2a0]",
  },
  info: {
    icon: <Info className="h-5 w-5" />,
    className:
      "border-[rgba(255,255,255,0.12)] bg-[linear-gradient(180deg,rgba(26,26,31,0.84),rgba(14,14,19,0.82))] text-[var(--ink-strong)]",
  },
};

interface GlassToastViewportProps {
  items: GlassToastItem[];
  onDismiss: (id: string) => void;
}

export function GlassToastViewport({ items, onDismiss }: GlassToastViewportProps) {
  if (!items.length) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-[min(100%,24rem)] flex-col gap-3">
      {items.map((item) => {
        const tone = toneStyles[item.tone];

        return (
          <div
            key={item.id}
            className={cn(
              "pointer-events-auto overflow-hidden rounded-[24px] border px-4 py-4 shadow-[0_18px_48px_rgba(0,0,0,0.34)] backdrop-blur-2xl",
              tone.className,
            )}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 shrink-0">{tone.icon}</div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{item.title}</p>
                {item.description ? (
                  <p className="mt-1 text-sm leading-6 text-inherit/80">{item.description}</p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(item.id)}
                className="rounded-full p-1 text-inherit/70 transition hover:bg-white/8 hover:text-inherit"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
