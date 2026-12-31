/** The offer to an Agent without the plugin: what PenguinHarness says above its message box. */
export const offer = {
  title: () => "AgentCanvas",
  promise: (lang: string) =>
    lang === "zh"
      ? "回复中可以带有图表、步骤、表单和小计算器。"
      : "Replies can carry charts, steps, forms and small calculators.",
  /** The Skill this one follows, with a digest of every release: a copy with another was edited. */
  replaces: {
    skill: "a2ui",
    released: [
      "2ff5cf0ecde3bfcb",
      "b725d3fd5bc3eb81",
      "9ffe41ed3640a07f",
      "0b6dd55a6c1fb936",
      "8210a8cd0b2d8265",
    ],
  },
};
