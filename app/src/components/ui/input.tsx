import * as React from "react";
import { cn } from "@/lib/utils";

const field =
  "w-full min-w-0 rounded-[10px] border border-rule bg-card px-3 py-2 text-body text-ink shadow-[inset_0_1px_2px_rgba(28,36,32,.04)] placeholder:text-placeholder transition-colors duration-150 ease-[cubic-bezier(.2,.7,.2,1)] hover:border-ink-soft/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:bg-paper-deep disabled:text-ink-soft aria-[invalid=true]:border-destructive aria-[invalid=true]:bg-destructive/5";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(field, "min-h-11", className)} {...props} />;
}
export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(field, "min-h-24 max-h-72 field-sizing-content [contain:inline-size]", className)} {...props} />;
}
export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(field, "min-h-11 base-select", className)} {...props} />;
}
export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-body font-medium text-ink", className)} {...props} />;
}
