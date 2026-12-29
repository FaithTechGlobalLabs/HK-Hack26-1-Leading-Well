import * as React from "react";
import { cn } from "@/lib/utils";

export function Checkbox({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type="checkbox"
      className={cn("checkbox size-6 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary", className)}
      {...props}
    />
  );
}
