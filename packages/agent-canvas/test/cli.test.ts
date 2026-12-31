import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const command = fileURLToPath(new URL("../dist/cli.js", import.meta.url));

const run = (args: readonly string[], input = "") => {
  const { status, stdout } = spawnSync(process.execPath, [command, ...args], {
    input,
    encoding: "utf8",
  });
  return { status, stdout };
};

describe("agent-canvas check", () => {
  it("names the line of each mistake and fails", () => {
    const reply = 'Hello\n\n<Stat value={3} />\n<Stat label="A" value={b.c} />\n';
    const { status, stdout } = run(["check", "-"], reply);
    expect(status).toBe(1);
    expect(stdout).toMatch(/^line 3: error: <Stat> `label` is missing/);
    expect(stdout).toMatch(/^line 4: error: <Stat> `value=\{b\.c\}`/m);
  });

  it("is content with a good reply", () => {
    expect(run(["check", "-"], '<Stat label="A" value={3} />')).toEqual({
      status: 0,
      stdout: "No problems.\n",
    });
  });

  it("says how it is used when it is not told what to do", () => {
    expect(run([]).status).toBe(2);
    expect(run(["check", "no-such-file"]).status).toBe(2);
  });
});
