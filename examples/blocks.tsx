/** Every block in every state, for looking at a change of the renderer. `?theme=dark&lang=zh`. */
import { createRoot } from "react-dom/client";
import { AgentCanvas } from "@prismshadow/agent-canvas/react";
import "@prismshadow/agent-canvas/style.css";
import { pretendShell } from "./pretend-shell.js";
import source from "./replies/blocks.md?raw";

const query = new URLSearchParams(location.search);
const theme = query.get("theme");
if (theme !== null) document.documentElement.dataset.theme = theme;

interface State {
  title: string;
  text: string;
}
const states: State[] = source
  .split(/^# /m)
  .slice(1)
  .map((part) => ({ title: part.split("\n")[0]!, text: part.slice(part.indexOf("\n")).trim() }));

const lang = query.get("lang");
const terminal = pretendShell();
const noted = pretendShell(
  undefined,
  "The sandbox of this conversation keeps the home folder read-only. A sign-in saved there will not last.",
);
createRoot(document.querySelector("#app")!).render(
  states.map(({ title, text }) => (
    <section key={title} className={/narrow/.test(title) ? "state narrow" : "state"} id={title}>
      <h2>{title}</h2>
      <AgentCanvas
        text={text}
        streaming={/arriving/.test(title)}
        active={!/answered/.test(title)}
        onSay={(said) => console.log(said)}
        {...(!/only be read/.test(title) && { terminal: /note/.test(title) ? noted : terminal })}
        {...(lang !== null && { lang })}
      />
    </section>
  )),
);
