import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Bar } from "../bar";
import { buttonVariants } from "../button";
import { Input, Select, Textarea } from "../input";
import { PageMasthead } from "../page-masthead";

const root = path.resolve(__dirname, "../../../..");

function read(relative: string) {
  return fs.readFileSync(path.join(root, relative), "utf8");
}

function classTokens(html: string) {
  return (html.match(/class="([^"]*)"/)?.[1] ?? "").split(/\s+/).filter(Boolean);
}

describe("Batch A: text scaling and compositor motion", () => {
  it("opts the document into OS text scaling", () => {
    const layout = read("src/app/layout.tsx");
    expect(layout).toContain('"text-scale": "scale"');
  });

  it("uses flexible min heights on text buttons and keeps icon buttons fixed", () => {
    const base = classTokens(`<i class="${buttonVariants()}">`);
    expect(base).toContain("min-h-11");
    expect(base).not.toContain("h-11");
    expect(base).not.toContain("whitespace-nowrap");

    const sm = classTokens(`<i class="${buttonVariants({ size: "sm" })}">`);
    expect(sm).toContain("min-h-10");
    expect(sm).not.toContain("h-10");

    const lg = classTokens(`<i class="${buttonVariants({ size: "lg" })}">`);
    expect(lg).toContain("min-h-12");
    expect(lg).not.toContain("h-12");

    const icon = classTokens(`<i class="${buttonVariants({ size: "icon" })}">`);
    expect(icon).toContain("h-10");
    expect(icon).toContain("w-10");
    expect(icon).not.toContain("min-h-10");
  });

  it("uses flexible min heights on inputs and selects while textareas keep min-h-24", () => {
    const input = classTokens(renderToStaticMarkup(<Input />));
    expect(input).toContain("min-h-11");
    expect(input).not.toContain("h-11");

    const select = classTokens(
      renderToStaticMarkup(
        <Select defaultValue="a">
          <option value="a">A</option>
        </Select>,
      ),
    );
    expect(select).toContain("min-h-11");
    expect(select).not.toContain("h-11");

    const textarea = classTokens(renderToStaticMarkup(<Textarea />));
    expect(textarea).toContain("min-h-24");
  });

  it("renders Bar as a meter with a compositor scaleX fill", () => {
    const html = renderToStaticMarkup(<Bar value={0.5} tone="warning" label="Warning" />);
    expect(html).toContain('role="meter"');
    expect(html).toContain("bg-warning");
    expect(html).toContain('aria-valuenow="50"');
    expect(html).toContain("scaleX(0.5)");
    expect(html).toContain("origin-left");
    expect(html).toContain("transition-transform");
    expect(html).not.toContain("transition-[width]");
    expect(html).not.toMatch(/style="[^"]*width/);

    const clamped = renderToStaticMarkup(<Bar value={1.4} label="Clamped" />);
    expect(clamped).toContain("scaleX(1)");
    expect(clamped).toContain('aria-valuenow="100"');

    const low = renderToStaticMarkup(<Bar value={-0.2} label="Low" />);
    expect(low).toContain("scaleX(0)");
    expect(low).toContain('aria-valuenow="0"');
  });

  it("defines fluid heading utilities and applies them with balanced wrapping", () => {
    const css = read("src/app/globals.css");
    expect(css).toContain(".text-fluid-masthead");
    expect(css).toContain("clamp(2rem, 1.25rem + 1.75vw, 2.5rem)");
    expect(css).toContain(".text-fluid-display");
    expect(css).toContain("clamp(1.5rem, 1.25rem + 1vw, 2rem)");
    expect(css).toContain("line-height: 1.1");
    expect(css).toContain("line-height: 1.15");

    const masthead = renderToStaticMarkup(<PageMasthead title="Leader" lede="Lede" />);
    const h1Classes = (masthead.match(/<h1[^>]*class="([^"]*)"/)?.[1] ?? "").split(/\s+/);
    expect(h1Classes).toContain("text-fluid-masthead");
    expect(h1Classes).toContain("text-balance");

    expect(read("src/app/page.tsx")).toContain("text-fluid-masthead");
    expect(read("src/app/care/[token]/page.tsx")).toContain("text-fluid-display");
    expect(read("src/app/s/[token]/page.tsx")).toContain("text-fluid-display");
    expect(read("src/app/leader/page.tsx")).toContain("text-fluid-display");
  });

  it("uses a scaleX transition for the survey progress fill", () => {
    const source = read("src/components/survey/survey-form.tsx");
    expect(source).toContain("transition-transform");
    expect(source).toContain("origin-left");
    expect(source).toContain("scaleX(");
    expect(source).not.toContain("transition-[width]");
  });
});
