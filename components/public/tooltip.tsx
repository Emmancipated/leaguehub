"use client";

import * as React from "react";
import { Info } from "lucide-react";

interface TooltipProps {
  label: string;
  children: React.ReactNode;
}

export function Tooltip({ label, children }: TooltipProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <div
      className="inline-flex items-center gap-1 relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      {children}
      <Info
        className="h-3 w-3 text-slate-400 cursor-help opacity-60 hover:opacity-100 transition-opacity"
      />
      {open && (
        <div className="absolute z-50 mt-1 px-2 py-1 rounded bg-slate-900 text-white text-[10px] leading-none whitespace-nowrap shadow-lg pointer-events-none">
          {label}
        </div>
      )}
    </div>
  );
}
