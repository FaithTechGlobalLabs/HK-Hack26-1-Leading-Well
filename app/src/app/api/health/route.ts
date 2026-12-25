import { aiEnabled } from "@/lib/ai";
import { runtimeMode } from "@/lib/runtime-mode";

export const dynamic = "force-dynamic";

export function GET() {
  const mode = runtimeMode();
  const ai = aiEnabled() ? "openai" : "mock";
  if (mode.kind === "misconfigured") {
    return Response.json({ ok: false, storage: "unconfigured", ai }, { status: 503 });
  }
  return Response.json({ ok: true, storage: mode.kind, ai });
}
