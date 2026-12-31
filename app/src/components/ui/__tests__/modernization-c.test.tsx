import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatStrip } from "../stat-strip";

const root = path.resolve(__dirname, "../../../..");

function read(relative: string) {
  return fs.readFileSync(path.join(root, relative), "utf8");
}

function walk(dir: string, files: string[] = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (/\.(tsx?|css)$/.test(entry.name)) files.push(full);
  }
  return files;
}

describe("Batch C: container queries and deferred long lists", () => {
  it("wraps StatStrip in a container and preserves columns and odd-last span logic", () => {
    const items = Array.from({ length: 5 }, (_, i) => ({ label: `Label ${i}`, value: i }));
    const strip = renderToStaticMarkup(<StatStrip columns={5} items={items} />);
    expect(strip).toContain('class="@container w-full"');
    const dlClasses = (strip.match(/<dl[^>]*class="([^"]*)"/)?.[1] ?? "").split(/\s+/);
    expect(dlClasses).toContain("grid-cols-6");
    expect(dlClasses).toContain("@md:grid-cols-5");
    expect(strip).toContain("col-span-2 @md:col-span-1");
    expect(strip).toContain("col-span-3 @md:col-span-1");
    expect(strip).not.toContain("sm:grid-cols");

    const even = renderToStaticMarkup(<StatStrip items={items.slice(0, 4)} />);
    expect(even).toContain("grid-cols-2 @md:grid-cols-4");
    expect(even).not.toContain("col-span-2");

    const three = renderToStaticMarkup(<StatStrip columns={3} items={items.slice(0, 3)} />);
    expect(three).toContain("grid-cols-1 @sm:grid-cols-3");
  });

  it("renders border-free care brief wells with container-driven columns", () => {
    const six = Array.from({ length: 6 }, (_, i) => ({ label: `Label ${i}`, value: i }));
    const html = renderToStaticMarkup(<StatStrip variant="wells" items={six} />);
    expect(html).toContain('class="@container w-full"');
    expect(html).toContain("grid-cols-2 @md:grid-cols-3");
    const classes = Array.from(html.matchAll(/class="([^"]*)"/g)).flatMap((m) => m[1].split(/\s+/));
    expect(classes).not.toContain("border");
    expect(classes.filter((c) => c === "rounded-full")).toHaveLength(0);

    const four = renderToStaticMarkup(<StatStrip variant="wells" columns={4} items={six.slice(0, 4)} />);
    expect(four).toContain("grid-cols-1 @sm:grid-cols-2 @2xl:grid-cols-[1fr_1fr_1.6fr_1fr]");
  });

  it("uses container hooks on the attention queue and keeps the care brief calm", () => {
    const queue = read("src/components/care/attention-queue.tsx");
    expect(queue).toContain("@container");
    expect(queue).toContain("@md:grid-cols-[auto_1fr_auto]");
    expect(queue).toContain("@md:items-start");
    expect(queue).not.toContain("sm:grid-cols-[auto_1fr_auto]");

    const brief = read("src/components/care/care-brief-card.tsx");
    expect(brief).toContain('variant="wells"');
    expect(brief).not.toContain("border");
    expect(brief).not.toContain("rounded-full");
  });

  it("uses container width for the needs chart plate", () => {
    const source = read("src/app/leader/seasons/[id]/page.tsx");
    expect(source).toContain('className="@container overflow-hidden"');
    expect(source).toContain("@lg:grid-cols-3 @lg:divide-x @lg:divide-y-0");
    expect(source).not.toContain("lg:grid-cols-3 lg:divide-x lg:divide-y-0");
  });

  it("defines defer-render and applies it only to the long-container call sites", () => {
    const css = read("src/app/globals.css");
    expect(css).toContain(".defer-render");
    expect(css).toContain("content-visibility: auto");
    expect(css).toContain("contain-intrinsic-size: auto 40rem");

    const files = walk(path.join(root, "src")).filter(
      (file) => !file.includes("__tests__") && !file.endsWith("globals.css"),
    );
    const callSites = files
      .filter((file) => fs.readFileSync(file, "utf8").includes("defer-render"))
      .map((file) => path.relative(path.join(root, "src"), file))
      .sort();
    expect(callSites).toEqual([
      "app/leader/care/[groupId]/page.tsx",
      "app/pastor/care/[groupId]/page.tsx",
      "app/pastor/hub/page.tsx",
      "app/pastor/page.tsx",
    ]);

    expect(read("src/components/care/attention-queue.tsx")).not.toContain("defer-render");
    expect(read("src/app/care/[token]/page.tsx")).not.toContain("defer-render");
  });
});
