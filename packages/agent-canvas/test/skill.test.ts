import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { check, parse, resolve } from "../src/index.js";

const skill = readFileSync(new URL("../skills/agent-canvas/SKILL.md", import.meta.url), "utf8");

describe("the Skill", () => {
  it("shows a model only what works", () => {
    const examples = [...skill.matchAll(/^```\n([^]*?)^```/gm)].map((found) => found[1]!);
    expect(examples).not.toEqual([]);
    for (const example of examples) {
      expect(check(example)).toEqual([]);
      expect(resolve(parse(example)).nodes.some(({ type }) => type === "card")).toBe(true);
    }
  });
});
