import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

const root = new URL("..", import.meta.url);

it("names in its table every module it brings, and ships what they point at", async () => {
  const table = JSON.parse(readFileSync(new URL("ifaces.json", root), "utf8"));
  const { default: plugin } = await import(new URL("dist/index.js", root).href);
  expect(table.plugin.modules).toHaveLength(plugin.modules.length);

  const given = Object.values<{ contributes: Record<string, Record<string, string>[]> }>(
    table.modules,
  ).flatMap((module) => Object.entries(module.contributes));
  const of = (slot: string) => given.filter(([name]) => name === slot).flatMap(([, all]) => all);
  // The web half runs only beside the server half that it names.
  expect(table.plugin.modules).toContain(of("WebAppModule.serverModules")[0]!.module);
  expect(table.browser.modules).toHaveLength(1);
  for (const skill of of("PluginLibraryModule.skills")) {
    expect(existsSync(new URL(`${skill.path}/SKILL.md`, root))).toBe(true);
  }
  for (const card of of("PluginLibraryModule.cards")) {
    expect(existsSync(new URL(card.icon!, root))).toBe(true);
  }
});
