import { Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { AssistantChat } from "@/components/care/assistant-chat";
import { CareUnavailable } from "@/components/care/unavailable";
import { ConsentGate } from "@/components/pilot/consent-gate";
import { PageMasthead } from "@/components/ui/page-masthead";
import { PILOT_CONSENT_VERSION } from "@/lib/pilot/consent";
import { getRepo } from "@/lib/data";
import { pageUser } from "@/lib/page-auth";

export default async function AssistantPage() {
  const repo = getRepo();
  const user = await pageUser(repo);
  const staffConsent = repo.getStaffConsent ? await repo.getStaffConsent(user, PILOT_CONSENT_VERSION) : true;
  if (!staffConsent) return <ConsentGate />;
  if (!repo.care) return <CareUnavailable />;
  const t = await getTranslations("assistant");
  const starters = [1, 2, 3, 4].map((i) => ({
    displayText: t(`starters.${i}.label`),
    prompt: t(`starters.${i}.prompt`),
  }));

  return (
    <div
      className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-6 sm:gap-6 sm:px-6 sm:py-8"
      data-testid="care-assistant-page"
    >
      <PageMasthead
        title={t("title")}
        lede={t("subtitle")}
        icon={<Sparkles className="size-5" />}
        tone="bg-gradient-to-br from-[oklch(0.606_0.25_292)] to-[oklch(0.62_0.24_330)]"
      />
      <AssistantChat
        starters={starters}
        agentName={t("agentName")}
        welcomeTitle={t("welcomeTitle")}
        welcomeDescription={t("welcomeHint")}
      />
    </div>
  );
}
