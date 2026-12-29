import * as React from "react";
import { Button as OpenUIButton } from "@openuidev/react-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "pulse-press inline-flex items-center justify-center gap-2 rounded-full text-body font-medium transition-[background-color,border-color,color,box-shadow,transform,filter] duration-150 ease-[cubic-bezier(.2,.7,.2,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:border-rule disabled:bg-paper-deep disabled:text-ink-soft disabled:opacity-100 disabled:shadow-none disabled:[background-image:none]",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--primary-fill)] [background-image:var(--gradient-primary)] text-primary-foreground shadow-[0_8px_20px_-8px_oklch(0.606_0.25_292/0.65)] hover:brightness-110 hover:shadow-[0_10px_24px_-8px_oklch(0.606_0.25_292/0.75)] active:translate-y-px",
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

type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>["variant"]>;
type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>["size"]>;

const OPENUI_VARIANT: Record<ButtonVariant, "primary" | "secondary" | "tertiary"> = {
  default: "primary",
  outline: "secondary",
  secondary: "secondary",
  ghost: "tertiary",
  destructive: "primary",
  link: "tertiary",
};

const OPENUI_SIZE: Record<ButtonSize, "extra-small" | "small" | "medium" | "large"> = {
  default: "medium",
  sm: "small",
  lg: "large",
  icon: "medium",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  ref?: React.Ref<HTMLButtonElement>;
}

/** App button built on OpenUI's Button; icon-only buttons keep the compact plain primitive. */
export function Button({ className, variant, size, ref, ...props }: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className);
  if (size === "icon") {
    return <button ref={ref} className={classes} {...props} />;
  }
  return (
    <OpenUIButton
      ref={ref}
      variant={OPENUI_VARIANT[variant ?? "default"]}
      size={OPENUI_SIZE[size ?? "default"]}
      buttonType={variant === "destructive" ? "destructive" : "normal"}
      className={classes}
      {...props}
    />
  );
}
