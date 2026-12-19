import { getImportConnector } from "@/lib/care/connectors";

export async function GET(_request: Request, { params }: { params: Promise<{ connector: string }> }) {
  const { connector } = await params;
  const spec = getImportConnector(connector);
  if (!spec) return new Response("Not found", { status: 404 });
  return new Response(`${spec.sample}\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${spec.id}-template.csv"`,
    },
  });
}
