import { describe, expect, it } from "vitest";
import { scrubPII } from "../pii";

describe("scrubPII name and contact fixtures", () => {
  it.each([
    ["Peter Chan will lead next week", "[name] will lead next week"],
    ["pastor david prayed with me", "pastor [name] prayed with me"],
    ["My wife Mary is sick", "My wife [name] is sick"],
    ["阿明會來", "[姓名]會來"],
    ["Dr Chan will visit", "Dr [name] will visit"],
    ["我見到陳小明會去", "我見到[姓名]會去"],
  ])("redacts %s", (input, expected) => {
    const result = scrubPII(input);
    expect(result.text).toBe(expected);
    expect(result.redactions).toBeGreaterThan(0);
  });

  it("keeps the existing phone, HKID and email fixtures passing", () => {
    expect(scrubPII("call me on 6123 4567").text).toBe("call me on [phone]");
    expect(scrubPII("my HKID is A123456(7)").text).toBe("my HKID is [id]");
    expect(scrubPII("email me at peter.chan@example.org").text).toBe("email me at [email]");
    const intro = scrubPII("call me Peter Chan on 6123 4567");
    expect(intro.text).toBe("call me [name] on [phone]");
    expect(intro.text).not.toMatch(/\d/);
  });

  it.each([
    "I am called to serve",
    "God will lead us",
    "Please pray for my family",
    "This Sunday we meet in Hong Kong",
  ])("does not redact ordinary prose: %s", (input) => {
    const result = scrubPII(input);
    expect(result.text).toBe(input);
    expect(result.redactions).toBe(0);
  });
});
