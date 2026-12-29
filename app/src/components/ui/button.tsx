import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-[12px] text-body font-medium transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-[cubic-bezier(.2,.7,.2,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:border-rule disabled:bg-paper-deep disabled:text-ink-soft disabled:opacity-100 disabled:shadow-none",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_2px_8px_oklch(0.55_0.21_263/0.22)] hover:bg-primary-hover active:translate-y-px",
        outline: "border border-rule bg-card text-ink hover:border-ink-soft/40 hover:bg-paper-deep active:translate-y-px",
        secondary: "bg-accent text-primary hover:bg-accent/70 active:translate-y-px",
        ghost: "text-ink-soft hover:bg-paper-deep hover:text-ink active:translate-y-px",
        destructive: "bg-destructive text-white hover:bg-destructive/90 active:translate-y-px",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-11 px-4 py-2",
        sm: "min-h-10 px-3 text-compact",
        lg: "min-h-12 px-6 text-prose",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  ref?: React.Ref<HTMLButtonElement>;
}

export function Button({ className, variant, size, ref, ...props }: ButtonProps) {
  return <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
