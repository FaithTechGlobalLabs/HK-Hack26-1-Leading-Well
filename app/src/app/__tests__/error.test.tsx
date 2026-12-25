import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import ErrorBoundary from "../error";
import { RUNTIME_CONFIG_DIGEST, RuntimeConfigError } from "@/lib/runtime-mode";
import en from "../../../messages/en.json";

function render(error: Error & { digest?: string }) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={{ errors: en.errors }} timeZone="Asia/Hong_Kong">
      <ErrorBoundary error={error} reset={vi.fn()} />
    </NextIntlClientProvider>,
  );
}

describe("root error boundary", () => {
  it("shows the configuration fix for a RuntimeConfigError", () => {
    const html = render(new RuntimeConfigError());
    expect(html).toContain("Storage is not configured");
    expect(html).toContain("NEXT_PUBLIC_SUPABASE_URL");
    expect(html).toContain("NEXT_PUBLIC_SUPABASE_ANON_KEY");
    expect(html).toContain("DEMO_MODE=1");
  });

  it("shows the configuration fix when Next redacts a production server error to its digest", () => {
    const redacted = Object.assign(new Error("An error occurred in the Server Components render."), {
      digest: RUNTIME_CONFIG_DIGEST,
    });
    const html = render(redacted);
    expect(html).toContain("Storage is not configured");
  });

  it("shows the generic message for other errors", () => {
    const html = render(new Error("boom"));
    expect(html).toContain("Something went wrong");
    expect(html).not.toContain("NEXT_PUBLIC_SUPABASE_URL");
  });
});
