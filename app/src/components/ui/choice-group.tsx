import * as React from "react";
import { cn } from "@/lib/utils";

export type ChoiceOption = {
  value: string;
  label: React.ReactNode;
  ariaLabel?: string;
  testId?: string;
  disabled?: boolean;
};

type CommonProps = {
  name: string;
  label: string;
  options: ChoiceOption[];
  variant?: "segmented" | "list";
  columns?: number;
  lowLabel?: React.ReactNode;
  highLabel?: React.ReactNode;
  hideLabel?: boolean;
  className?: string;
  optionsClassName?: string;
  labelClassName?: string;
  optionClassName?: string;
};

type SingleProps = CommonProps & {
  mode?: "single";
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
};

type MultiProps = CommonProps & {
  mode: "multi";
  value?: string[];
  defaultValue?: string[];
  onChange?: (values: string[]) => void;
};

export type ChoiceGroupProps = SingleProps | MultiProps;

/**
 * Shared selection control for scales, emotions and multi-select choices.
 * Uses native radio/checkbox inputs so screen readers, arrow keys, Space and
 * form submission work without custom key handling.
 */
export function ChoiceGroup(props: ChoiceGroupProps) {
  const {
    name,
    label,
    options,
    variant = "segmented",
    columns,
    lowLabel,
    highLabel,
    hideLabel,
    className,
    optionsClassName,
    labelClassName,
    optionClassName,
  } = props;
  const isMulti = props.mode === "multi";
  const value = props.value;
  const defaultValue = props.defaultValue;
  const onChange = props.onChange;
  const controlled = isMulti ? Array.isArray(value) : value !== undefined;

  function checkedFor(optionValue: string) {
    if (isMulti) {
      if (controlled) return (value as string[]).includes(optionValue);
      return undefined;
    }
    if (controlled) return value === optionValue;
    return undefined;
  }

  function defaultCheckedFor(optionValue: string) {
    if (controlled) return undefined;
    if (isMulti) return (defaultValue as string[] | undefined)?.includes(optionValue) ?? false;
    return defaultValue === optionValue;
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (isMulti) {
      const fieldset = e.currentTarget.closest("fieldset");
      const next = Array.from(fieldset?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]:checked') ?? []).map((input) => input.value);
      (onChange as ((values: string[]) => void) | undefined)?.(next);
    } else {
      (onChange as ((next: string) => void) | undefined)?.(e.currentTarget.value);
    }
  }

  return (
    <fieldset className={cn("flex flex-col gap-1.5", className)}>
      <legend className={cn(hideLabel ? "sr-only" : "text-body font-medium text-ink", labelClassName)}>{label}</legend>
      <div
        className={cn(
          variant === "list"
            ? isMulti
              ? "grid grid-cols-1 gap-2 sm:grid-cols-2"
              : "flex flex-col gap-2"
            : "grid overflow-hidden rounded-[12px] bg-card ring-1 ring-rule",
          variant === "segmented" && !columns && "flex flex-wrap",
          optionsClassName,
        )}
        style={variant === "segmented" && columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}
      >
        {options.map((o) => {
          const inputType = isMulti ? "checkbox" : "radio";
          const checked = checkedFor(o.value);
          const defaultChecked = defaultCheckedFor(o.value);
          if (variant === "list") {
            return (
              <label
                key={o.value}
                data-testid={o.testId}
                data-value={o.value}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] bg-card px-3 py-2 text-body leading-snug text-ink ring-1 ring-rule/70 transition-colors duration-150 ease-[cubic-bezier(.2,.7,.2,1)] hover:bg-paper-deep has-[:checked]:bg-steady-wash has-[:checked]:ring-primary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary",
                  o.disabled && "cursor-not-allowed opacity-50",
                  optionClassName,
                )}
              >
                <input
                  type={inputType}
                  name={name}
                  value={o.value}
                  checked={checked}
                  defaultChecked={defaultChecked}
                  disabled={o.disabled}
                  aria-label={o.ariaLabel}
                  onChange={handleChange}
                  className="checkbox size-6 shrink-0"
                />
                <span>{o.label}</span>
              </label>
            );
          }
          return (
            <label
              key={o.value}
              data-testid={o.testId}
              data-value={o.value}
              className={cn(
                "relative inline-flex min-h-11 cursor-pointer items-center justify-center border-l border-rule bg-card px-2 py-2 text-body font-medium text-ink transition-colors duration-150 ease-[cubic-bezier(.2,.7,.2,1)] first:border-l-0 hover:bg-paper-deep has-[:checked]:bg-accent has-[:checked]:font-semibold has-[:checked]:text-primary has-[:checked]:shadow-[inset_0_0_0_1.5px_oklch(0.606_0.25_292/0.55)] has-[:focus-visible]:z-10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-primary",
                o.disabled && "cursor-not-allowed opacity-50",
                optionClassName,
              )}
            >
              <input
                type={inputType}
                name={name}
                value={o.value}
                checked={checked}
                defaultChecked={defaultChecked}
                disabled={o.disabled}
                aria-label={o.ariaLabel ?? (typeof o.label === "string" ? o.label : undefined)}
                onChange={handleChange}
                className="sr-only"
              />
              <span className="block text-center">{o.label}</span>
            </label>
          );
        })}
      </div>
      {(lowLabel || highLabel) && (
        <div className="flex justify-between gap-2 text-compact text-ink-soft">
          <span>{lowLabel}</span>
          <span>{highLabel}</span>
        </div>
      )}
    </fieldset>
  );
}
