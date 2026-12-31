import * as React from "react";
import { Tag, type TagVariant } from "@openuidev/react-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex shrink-0 align-middle", {
  variants: {
    variant: {
      default: "",
      secondary: "",
      outline: "",
      warning: "",
      success: "",
      destructive: "",
    },
  },
  defaultVariants: { variant: "default" },
});

const TAG_VARIANTS: Record<NonNullable<VariantProps<typeof badgeVariants>["variant"]>, TagVariant> = {
  default: "info",
  secondary: "neutral",
  outline: "neutral",
  warning: "warning",
  success: "success",
  destructive: "danger",
};

/** Status seal rendered with OpenUI's Tag so badges share the app-wide OpenUI theme. */
export function Badge({
  className,
  variant = "default",
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return (
    <span {...props} className={cn(badgeVariants({ variant }), className)}>
      <Tag variant={TAG_VARIANTS[variant ?? "default"]} size="sm" text={children} className="rounded-full px-2.5" />
    </span>
  );
}
