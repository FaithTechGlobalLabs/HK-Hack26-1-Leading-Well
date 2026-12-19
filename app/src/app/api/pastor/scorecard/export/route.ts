import { getRepo } from "@/lib/data";
import { PILOT_CONSENT_VERSION } from "@/lib/pilot/consent";
import { periodFromQuery, toScorecardCsv } from "@/lib/pilot/scorecard";

export async function GET(request: Request) {
  const repo = getRepo();
  const user = await repo.getCurrentUser();
  if (!user || user.role !== "pastor") return new Response("Forbidden", { status: 403 });
  if (repo.getStaffConsent && !(await repo.getStaffConsent(user, PILOT_CONSENT_VERSION))) {
    return new Response("Consent required", { status: 403 });
  }
  if (!repo.getPilotScorecard) return new Response("Not available", { status: 404 });
  const url = new URL(request.url);
  const period = periodFromQuery(url.searchParams.get("start"), url.searchParams.get("end"));
  const scorecard = await repo.getPilotScorecard(user.church_id, period);
  return new Response(toScorecardCsv(scorecard), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=pilot-scorecard.csv",
    },
  });
}
