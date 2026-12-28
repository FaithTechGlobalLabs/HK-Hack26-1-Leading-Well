import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/leader" }));

import { MobileNav } from "../../mobile-nav";
import { ChoiceGroup } from "../choice-group";
import { Input } from "../input";

const root = path.resolve(__dirname, "../../../..");

function read(relative: string) {
  return fs.readFileSync(path.join(root, relative), "utf8");
}

function classTokens(html: string) {
  return (html.match(/class="([^"]*)"/)?.[1] ?? "").split(/\s+/).filter(Boolean);
}

describe("Batch B: validation, mobile navigation, and disclosure motion", () => {
  it("renders the mobile navigation details fallback with accessible links", () => {
    const html = renderToStaticMarkup(
      <MobileNav
        label="Menu"
        links={[
          { href: "/leader", label: "Groups" },
          { href: "/leader/care/group-demo", label: "Care" },
        ]}
      />,
    );
    expect(html).toContain("<details");
    expect(html).toContain("mobile-nav-details");
    expect(html).toContain("<summary");
    expect(html).toContain('aria-label="Menu"');
    expect(html).toContain('href="/leader"');
    expect(html).toContain('href="/leader/care/group-demo"');
    expect(html).toContain("Groups");
    expect(html).toContain("Care");
    expect(html).not.toContain('role="menu"');
    expect(html).not.toContain("aria-haspopup");
    expect(html).not.toContain("mobile-nav-panel");
  });

  it("declares the progressive popover enhancement contract", () => {
    const source = read("src/components/mobile-nav.tsx");
    expect(source).toContain("popoverTarget");
    expect(source).toContain('popover="auto"');
    expect(source).toContain("mobile-nav-popover");
    expect(source).toContain("hidePopover()");
    expect(source).toContain('"popover" in HTMLElement.prototype');
    expect(source).not.toContain('role="menu"');
    expect(source).not.toContain("aria-haspopup");
  });

  it("adds shared invalid styling hooks to fields and native validation CSS", () => {
    const input = classTokens(renderToStaticMarkup(<Input />));
    expect(input).toContain("aria-[invalid=true]:border-destructive");
    expect(input).toContain("aria-[invalid=true]:bg-destructive/5");

    const css = read("src/app/globals.css");
    expect(css).toContain(":user-invalid");
    expect(css).toContain('[aria-invalid="true"]');
    expect(css).toContain("border-color: var(--destructive)");
  });

  it("keeps the existing ChoiceGroup radio contract unchanged", () => {
    const html = renderToStaticMarkup(
      <ChoiceGroup
        name="pulse-walk"
        label="Walk with God"
        defaultValue="3"
        options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: n, ariaLabel: `Walk: ${n}` }))}
      />,
    );
    expect((html.match(/type="radio"/g) ?? []).length).toBe(5);
    expect(html).toContain('value="3"');
    expect(html).not.toContain("aria-pressed");
  });

  it("scopes the intrinsic disclosure animation and keeps reduced motion off", () => {
    const css = read("src/app/globals.css");
    expect(css).toContain("interpolate-size: allow-keywords");
    expect(css).toContain("@supports selector(::details-content)");
    expect(css).toContain("details:not(.mobile-nav-details)::details-content");
    expect(css).toContain("block-size: 0");
    expect(css).toContain("block-size: auto");
    expect(css).toContain("content-visibility: hidden");
    expect(css).toContain("240ms cubic-bezier(0.2, 0.7, 0.2, 1)");
    expect(css).toContain("transition-behavior: allow-discrete");
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*::details-content[\s\S]*transition: none !important/);
  });

  it("declares popover and anchor-positioning fallbacks in the right order", () => {
    const css = read("src/app/globals.css");
    expect(css).toContain("@supports selector(:popover-open)");
    expect(css).toContain(".mobile-nav-popover");
    expect(css).toContain("@supports (selector(:popover-open) and (position-area: block-end))");
    expect(css).toContain("position-area: block-end span-inline-end");
    expect(css).toContain("position-try-fallbacks: flip-block, flip-inline");
    const positionBlock = css.slice(css.indexOf("position-area: block-end span-inline-end") - 200);
    expect(positionBlock).toContain("margin: 0");
    expect(positionBlock).toContain("inset: auto");
  });
});
