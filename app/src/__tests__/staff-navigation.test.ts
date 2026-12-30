import { describe, expect, it } from "vitest";
import { staffBaseLinks } from "@/components/staff-nav-links";

const labels = {
  careOverview: "Care overview",
  hub: "Hub",
  catalog: "Catalog",
  groups: "My groups",
  operations: "Operations",
};

const cases: Array<{
  role: "pastor" | "leader" | null;
  isOperator: boolean;
  expectedHrefs: string[];
}> = [
  { role: "pastor", isOperator: false, expectedHrefs: ["/pastor/care", "/pastor/hub", "/pastor"] },
  { role: "pastor", isOperator: true, expectedHrefs: ["/pastor/care", "/pastor/hub", "/pastor", "/ops/pilot"] },
  { role: "leader", isOperator: false, expectedHrefs: ["/leader"] },
  { role: "leader", isOperator: true, expectedHrefs: ["/leader", "/ops/pilot"] },
  { role: null, isOperator: false, expectedHrefs: [] },
  { role: null, isOperator: true, expectedHrefs: ["/ops/pilot"] },
];

describe("staffBaseLinks", () => {
  it.each(cases)("role=$role isOperator=$isOperator returns expected links", ({ role, isOperator, expectedHrefs }) => {
    const links = staffBaseLinks(role, isOperator, labels);
    const hrefs = links.map((l) => l.href);

    expect(hrefs).toEqual(expectedHrefs);
    expect(new Set(hrefs)).toEqual(new Set(expectedHrefs));
    expect(links.length).toBeLessThanOrEqual(4);
    expect(hrefs).not.toContain("/assistant");
    for (const href of hrefs) {
      expect(href.endsWith("/assistant")).toBe(false);
    }
    expect(hrefs.includes("/ops/pilot")).toBe(isOperator);
    expect(new Set(hrefs).size).toBe(links.length);
    for (const link of links) {
      expect(typeof link.label).toBe("string");
      expect(link.label.trim().length).toBeGreaterThan(0);
    }
  });

  it("uses the supplied nav labels for each destination", () => {
    const pastor = staffBaseLinks("pastor", true, labels);
    expect(pastor.map((l) => l.label)).toEqual([
      labels.careOverview,
      labels.hub,
      labels.catalog,
      labels.operations,
    ]);
    expect(staffBaseLinks("leader", false, labels)[0].label).toBe(labels.groups);
  });
});
