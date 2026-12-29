"use client";

import {
  AgentInterface,
  fetchLLM,
  openAIAdapter,
  openAIMessageFormat,
  type ConversationStarterProps,
} from "@openuidev/react-ui";
import { useEffect } from "react";
import { Sparkles } from "lucide-react";
import { library } from "@/lib/openui";

const llm = fetchLLM({
  url: "/api/assistant",
  streamAdapter: openAIAdapter(),
  messageFormat: openAIMessageFormat,
});

export function AssistantChat({
  starters,
  agentName,
  welcomeTitle,
  welcomeDescription,
}: {
  starters: ConversationStarterProps[];
  agentName: string;
  welcomeTitle: string;
  welcomeDescription: string;
}) {
  useEffect(() => {
    const shell = document.querySelector('[data-testid="care-assistant"]');
    if (!shell) return;
    const sync = () => {
      shell.querySelectorAll("button[aria-label]").forEach((button) => {
        const label = button.getAttribute("aria-label");
        if (label) button.setAttribute("title", label);
      });
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(shell, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return (
    <div
      className="care-assistant-shell h-[calc(100dvh-15rem)] min-h-[560px] overflow-hidden rounded-[18px] bg-card ring-1 ring-black/[0.04] shadow-[0_1px_2px_rgba(16,24,40,0.05),0_14px_34px_-16px_rgba(16,24,40,0.32)] dark:ring-white/[0.07]"
      data-testid="care-assistant"
    >
      <AgentInterface
        llm={llm}
        componentLibrary={library}
        agentName={agentName}
        starters={starters}
        scrollVariant="always"
        disableThemeProvider
      >
        <AgentInterface.Welcome
          title={welcomeTitle}
          description={welcomeDescription}
          image={
            <span
              aria-hidden
              className="grid size-14 place-items-center rounded-[16px] bg-gradient-to-br from-primary to-[oklch(0.62_0.24_330)] text-white shadow-[0_6px_18px_oklch(0.606_0.25_292/0.35)]"
            >
              <Sparkles className="size-6" />
            </span>
          }
          starters={starters}
        />
      </AgentInterface>
    </div>
  );
}
