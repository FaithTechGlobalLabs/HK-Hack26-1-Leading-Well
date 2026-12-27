"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "./ui/button";

export interface CopyButtonProps {
  value: string;
  label: string;
  copiedLabel: string;
  failedLabel: string;
  textareaLabel: string;
  testId?: string;
}

type CopyState = "idle" | "copied" | "failed";

function copyWithTextarea(value: string, restoreTo: HTMLElement | null): boolean {
  const element = document.createElement("textarea");
  element.value = value;
  element.setAttribute("readonly", "");
  element.setAttribute("aria-hidden", "true");
  element.tabIndex = -1;
  element.style.position = "fixed";
  element.style.top = "0";
  element.style.left = "0";
  element.style.opacity = "0";
  let tookFocus = false;
  try {
    document.body.appendChild(element);
    element.focus({ preventScroll: true });
    tookFocus = document.activeElement === element;
    element.select();
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    if (element.parentNode) element.parentNode.removeChild(element);
    if (tookFocus && restoreTo?.isConnected) restoreTo.focus({ preventScroll: true });
  }
}

async function copyText(value: string, restoreTo: HTMLElement | null): Promise<boolean> {
  if (typeof navigator !== "undefined") {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch {
      // Fall through to the textarea fallback.
    }
  }
  return copyWithTextarea(value, restoreTo);
}

export function CopyButton({
  value,
  label,
  copiedLabel,
  failedLabel,
  textareaLabel,
  testId = "copy-button",
}: CopyButtonProps) {
  const [state, setState] = useState<CopyState>("idle");
  const [failureCount, setFailureCount] = useState(0);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (state !== "failed" || !textareaRef.current) return;
    textareaRef.current.focus();
    textareaRef.current.select();
  }, [state, failureCount]);

  async function handleCopy() {
    if (await copyText(value, buttonRef.current)) {
      setState("copied");
      setTimeout(() => setState((current) => (current === "copied" ? "idle" : current)), 2000);
      return;
    }
    setState("failed");
    setFailureCount((count) => count + 1);
  }

  const copied = state === "copied";
  const failed = state === "failed";

  return (
    <div className="flex max-w-full flex-col items-start gap-2">
      <Button ref={buttonRef} type="button" variant="outline" size="sm" onClick={handleCopy} data-testid={testId}>
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        {copied ? copiedLabel : label}
      </Button>
      <p
        role="status"
        aria-live="polite"
        data-testid={`${testId}-status`}
        className={failed ? "text-compact text-destructive" : "sr-only"}
      >
        {copied ? copiedLabel : failed ? failedLabel : ""}
      </p>
      {failed && (
        <textarea
          ref={textareaRef}
          readOnly
          value={value}
          aria-label={textareaLabel}
          data-testid={`${testId}-fallback`}
          rows={Math.min(8, Math.max(2, value.split("\n").length))}
          onFocus={(event) => event.currentTarget.select()}
          className="w-full min-w-60 max-w-full resize-y rounded-lg border bg-muted/40 p-2 text-compact focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        />
      )}
    </div>
  );
}
