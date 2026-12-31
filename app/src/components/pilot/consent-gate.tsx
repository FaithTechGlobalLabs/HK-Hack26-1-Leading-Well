import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";
import { SubmitButton } from "@/components/submit-button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { getRepo } from "@/lib/data";
import { copyFor, PILOT_CONSENT_VERSION } from "@/lib/pilot/consent";

async function acceptPilotConsentAction() {
  "use server";
  const repo = getRepo();
  const user = await repo.getCurrentUser();
  if (user && (user.role === "pastor" || user.role === "leader") && repo.acceptStaffConsent) {
    await repo.acceptStaffConsent(user, PILOT_CONSENT_VERSION);
  }
  revalidatePath("/leader");
  revalidatePath("/leader/resources");
  revalidatePath("/pastor/care");
  revalidatePath("/pastor/hub");
}

export async function ConsentGate() {
  const locale = await getLocale();
  const copy = copyFor(locale);
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-10" data-testid="consent-gate">
      <Card>
        <CardHeader>
          <h1 className="text-heading font-bold">{copy.title}</h1>
          <CardDescription>{copy.intro}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-body">
          <p>{copy.data}</p>
          <p>{copy.visibility}</p>
          <p>{copy.scorecard}</p>
          <form action={acceptPilotConsentAction}>
            <SubmitButton data-testid="consent-accept">{copy.accept}</SubmitButton>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
