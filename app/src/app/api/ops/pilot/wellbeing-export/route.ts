import { getFounderWellbeingReport, WellbeingUnavailableError } from "@/lib/care/wellbeing-service";
import { getRepo } from "@/lib/data";
import { getOperatorSession } from "@/lib/pilot/operator";

export async function GET() {
  const repo = getRepo();
  const session = await getOperatorSession(repo);
  if (!session) return new Response("Not found", { status: 404 });
  if (!repo.wellbeing) return new Response("Not found", { status: 404 });
  try {
    const report = await getFounderWellbeingReport(repo);
    return new Response(report.partnerCsv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": "attachment; filename=pilot-wellbeing-partner.csv",
      },
    });
  } catch (error) {
    if (error instanceof WellbeingUnavailableError) return new Response("Not found", { status: 404 });
    throw error;
  }
}
