import { getRepo } from "@/lib/data";
import { periodFromQuery } from "@/lib/pilot/scorecard";
import { getOperatorSession, loadOperatorData, toOperatorCsv } from "@/lib/pilot/operator";

export async function GET(request: Request) {
  const repo = getRepo();
  const session = await getOperatorSession(repo);
  if (!session) return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  const period = periodFromQuery(url.searchParams.get("start"), url.searchParams.get("end"));
  const data = await loadOperatorData(repo, period);
  return new Response(toOperatorCsv(data), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=pilot-operator-scorecard.csv",
    },
  });
}
