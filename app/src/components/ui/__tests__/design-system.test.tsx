import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Bar } from "../bar";
import { CardDescription, CardTitle } from "../card";
import { Checkbox } from "../checkbox";
import { ChoiceGroup } from "../choice-group";
import { buttonVariants } from "../button";

const root = path.resolve(__dirname, "../../../..");

function css() {
  return fs.readFileSync(path.join(root, "src/app/globals.css"), "utf8");
}

function token(name: string) {
  const match = css().match(new RegExp(`--${name}:\\s*oklch\\(([^)]+)\\)`));
  if (!match) throw new Error(`missing --${name}`);
  const [l, c, h] = match[1].split(/\s+/).map(Number);
  return { l, c, h };
}

function linearRgb({ l: L, c: C, h }: { l: number; c: number; h: number }) {
  const rad = (h * Math.PI) / 180;
  const a = C * Math.cos(rad);
  const b = C * Math.sin(rad);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.min(1, Math.max(0, v)));
}

function luminance(rgb: number[]) {
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrast(a: { l: number; c: number; h: number }, b: { l: number; c: number; h: number }) {
  const la = luminance(linearRgb(a));
  const lb = luminance(linearRgb(b));
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

describe("design tokens", () => {
  it("keeps the warning meter fill at least 3:1 against the muted track", () => {
    expect(contrast(token("warning"), token("muted"))).toBeGreaterThanOrEqual(3);
  });

  it("keeps placeholder and muted text at least 4.5:1 on cards", () => {
    expect(contrast(token("placeholder"), token("card"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token("muted-foreground"), token("card"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token("foreground"), token("card"))).toBeGreaterThanOrEqual(4.5);
  });

  it("defines three body steps, reduced motion, and no text-xs in UI primitives", () => {
    const source = css();
    const theme = source.match(/@theme\s*\{([\s\S]*?)\}/)?.[1] ?? "";
    for (const [step, value] of [
      ["compact", "0.8125rem"],
      ["body", "0.875rem"],
      ["prose", "1rem"],
      ["title", "1.125rem"],
      ["heading", "1.5rem"],
      ["display", "2rem"],
    ]) {
      expect(theme).toContain(`--text-${step}: ${value}`);
      expect(source.match(new RegExp(`--text-${step}:`, "g")) ?? []).toHaveLength(1);
    }
    expect(source).toContain("@media (prefers-reduced-motion: reduce)");
    expect(source).toContain("transition: none !important");
    expect(source).toContain(":where(a, button, summary, input, select, textarea):focus-visible");
    for (const file of ["card.tsx", "button.tsx", "badge.tsx", "input.tsx", "checkbox.tsx", "choice-group.tsx"]) {
      const ui = fs.readFileSync(path.join(root, "src/components/ui", file), "utf8");
      expect(ui).not.toMatch(/\btext-xs\b/);
      expect(ui).not.toMatch(/\buppercase\b/);
    }
  });
});

describe("ChoiceGroup", () => {
  it("renders a native radio scale with accessible names and preserved test ids", () => {
    const html = renderToStaticMarkup(
      <ChoiceGroup
        name="pulse-walk"
        label="Walk with God"
        defaultValue="3"
        lowLabel="1 - Low"
        highLabel="5 - High"
        options={[1, 2, 3, 4, 5].map((n) => ({
          value: String(n),
          label: n,
          ariaLabel: `Walk with God: ${n}`,
          testId: `pulse-walk-${n}`,
        }))}
      />,
    );
    expect(html).toContain("<fieldset");
    expect(html).toContain("<legend");
    expect(html).toContain("Walk with God");
    expect((html.match(/type="radio"/g) ?? []).length).toBe(5);
    expect(html).toContain('data-testid="pulse-walk-3"');
    expect(html).toContain('aria-label="Walk with God: 3"');
    expect(html).toMatch(/<input[^>]*checked=""[^>]*value="3"/);
    expect(html).toContain("1 - Low");
    expect(html).toContain("5 - High");
    expect(html).not.toContain("aria-pressed");
  });

  it("renders multi-select checkboxes at least 24px with checkbox semantics", () => {
    const html = renderToStaticMarkup(
      <ChoiceGroup
        mode="multi"
        variant="list"
        name="events"
        label="What helps you grow?"
        value={["prayer"]}
        onChange={() => {}}
        options={[
          { value: "prayer", label: "Prayer", testId: "opt-events-prayer" },
          { value: "study", label: "Bible study", testId: "opt-events-study" },
        ]}
      />,
    );
    expect((html.match(/type="checkbox"/g) ?? []).length).toBe(2);
    expect(html).toContain('data-testid="opt-events-prayer"');
    expect(html).toContain("size-6");
    expect(html).toMatch(/<input[^>]*checked=""[^>]*value="prayer"/);
    expect(html).not.toMatch(/<input[^>]*checked=""[^>]*value="study"/);
  });
});

describe("primitives", () => {
  it("uses the shared title and body scale on cards and compact buttons", () => {
    const html = renderToStaticMarkup(
      <div>
        <CardTitle>Title</CardTitle>
        <CardDescription>Description</CardDescription>
      </div>,
    );
    expect(html).toContain("text-title");
    expect(html).toContain("text-body");
    expect(buttonVariants({ size: "sm" })).toContain("text-compact");
    expect(buttonVariants()).not.toContain("text-xs");
  });

  it("darkens the warning meter fill and exposes meter semantics", () => {
    const html = renderToStaticMarkup(<Bar value={0.5} tone="warning" label="Warning" />);
    expect(html).toContain('role="meter"');
    expect(html).toContain("bg-warning");
    expect(html).toContain('aria-valuenow="50"');
  });

  it("keeps a visible focus treatment on interactive primitives", () => {
    expect(renderToStaticMarkup(<Checkbox />)).toContain("focus-visible:ring-2");
    for (const file of ["button.tsx", "input.tsx", "checkbox.tsx", "choice-group.tsx"]) {
      const ui = fs.readFileSync(path.join(root, "src/components/ui", file), "utf8");
      expect(ui).toContain("focus-visible");
    }
  });
});
