import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Select, Textarea } from "../input";

const root = path.resolve(__dirname, "../../../..");

function read(relative: string) {
  return fs.readFileSync(path.join(root, relative), "utf8");
}

function classTokens(html: string) {
  return (html.match(/class="([^"]*)"/)?.[1] ?? "").split(/\s+/).filter(Boolean);
}

describe("Batch D: progressive field sizing and select styling", () => {
  it("lets the shared textarea grow with a capped height while keeping its base classes", () => {
    const html = renderToStaticMarkup(<Textarea data-testid="note" />);
    const classes = classTokens(html);
    expect(html).toContain("<textarea");
    expect(html).toContain('data-testid="note"');
    expect(classes).toContain("min-h-24");
    expect(classes).toContain("max-h-72");
    expect(classes).toContain("field-sizing-content");
    expect(classes).toContain("w-full");
    expect(classes).not.toContain("resize-none");

    const copyButton = read("src/components/copy-button.tsx");
    const rawTextarea = copyButton.slice(copyButton.indexOf("<textarea"));
    expect(rawTextarea).not.toContain("field-sizing-content");
  });

  it("keeps Select a native select with the base-select marker and field classes", () => {
    const html = renderToStaticMarkup(
      <Select name="source" defaultValue="a" aria-label="Source">
        <option value="a">A</option>
        <option value="b">B</option>
      </Select>,
    );
    expect(html.startsWith("<select")).toBe(true);
    expect(html).toContain('name="source"');
    expect(html).toContain('aria-label="Source"');
    expect(html).toMatch(/<option value="a"[^>]*>A<\/option>/);
    expect(html).toMatch(/<option value="b"[^>]*>B<\/option>/);
    expect(html).not.toContain('role="listbox"');
    expect(html).not.toContain('role="combobox"');
    expect(html).not.toContain("aria-haspopup");
    const classes = classTokens(html);
    expect(classes).toContain("base-select");
    expect(classes).toContain("min-h-11");
    expect(classes).toContain("w-full");
    expect(classes).toContain("focus-visible:ring-2");
  });

  it("scopes customizable select styling behind @supports with >=13px picker text", () => {
    const css = read("src/app/globals.css");
    const supports = css.indexOf("@supports (appearance: base-select)");
    expect(supports).toBeGreaterThan(-1);
    expect(css.indexOf("appearance: base-select", supports)).toBeGreaterThan(supports);
    expect(css).toContain(".base-select::picker(select)");
    expect(css).toContain(".base-select::picker-icon");
    expect(css).toContain(".base-select option::checkmark");
    expect(css).toContain("content: \"✓\"");
    expect(css).toContain("font-size: 0.875rem");
    expect(css).toContain("border-radius: 12px");
    expect(css).toContain("var(--rule)");
  });

  it("gives w-auto and compact select call sites stable widths", () => {
    expect(read("src/components/care/prayer-form.tsx")).toContain("min-w-32");
    expect(read("src/app/leader/page.tsx")).toContain("min-w-28");
    expect(read("src/app/pastor/page.tsx")).toContain("min-w-36");
    expect(read("src/components/import-form.tsx")).toContain("min-w-36");
    expect(read("src/app/leader/seasons/[id]/page.tsx")).toContain("h-10 w-36 max-w-full shrink-0");
    expect(read("src/app/leader/seasons/[id]/page.tsx")).toContain("h-10 w-28 max-w-full shrink-0");
  });
});
