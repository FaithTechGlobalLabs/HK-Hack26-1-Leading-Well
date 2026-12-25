"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";

type CopyState = "idle" | "copied" | "failed";

function legacyCopy(text: string): boolean {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.top = "0";
  area.style.left = "-9999px";
  document.body.appendChild(area);
  const previous = document.activeElement;
  area.select();
  area.setSelectionRange(0, text.length);
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }
  area.remove();
  if (previous instanceof HTMLElement) previous.focus();
  return copied;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy copy path.
  }
  return legacyCopy(text);
}

export function CopyDigestButton({ groupId, text }: { groupId: string; text: string }) {
  const t = useTranslations("leader");
  const [state, setState] = useState<CopyState>("idle");

  return (
    <div className={state === "failed" ? "flex w-full min-w-0 flex-col gap-2" : "flex flex-col items-end gap-1"}>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-testid={`copy-digest-${groupId}`}
          aria-label={t("weeklyCopyAria")}
          onClick={async () => {
            setState((await copyText(text)) ? "copied" : "failed");
          }}
        >
          {t("weeklyCopy")}
        </Button>
        <p
          role="status"
          aria-live="polite"
          data-testid={`copy-digest-status-${groupId}`}
          className={state === "idle" ? "sr-only" : "text-compact text-muted-foreground"}
        >
          {state === "copied" ? t("weeklyCopied") : state === "failed" ? t("weeklyCopyFailed") : ""}
        </p>
      </div>
      {state === "failed" && (
        <Textarea
          data-testid={`copy-digest-text-${groupId}`}
          readOnly
          value={text}
          rows={Math.min(10, Math.max(4, text.split("\n").length))}
          aria-label={t("weeklyCopyTextLabel")}
          className="w-full font-mono text-compact"
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </div>
  );
}
