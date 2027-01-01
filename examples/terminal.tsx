/** A reply that asks the reader to sign in himself, in front of a pretended machine. */
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { AgentCanvas } from "@prismshadow/agent-canvas/react";
import type { AgentCanvasProps } from "@prismshadow/agent-canvas/react";
import "@prismshadow/agent-canvas/style.css";
import { pretendShell } from "./pretend-shell.js";

const zh = new URLSearchParams(location.search).get("lang") === "zh";
const question = zh ? "把网站发布到 Acme。" : "Publish the site to Acme.";
const reply = zh
  ? `网站已经构建好，发布前需要您登录 Acme。请在下面运行命令，按提示输入用户名和网页上的验证码。

<Terminal title="登录 Acme" command="acme login" />

登录完成后点“继续”，我就开始发布。`
  : `The site is built. Before I can publish it, you need to sign in to Acme. Run the command below; it asks for your name and for a code from their page.

<Terminal title="Sign in to Acme" command="acme login" />

Press Continue when it is done, and I will publish.`;

const shell = pretendShell();
const KEY = `agent-canvas-example-terminal-${zh ? "zh" : "en"}`;
const store: NonNullable<AgentCanvasProps["store"]> = {
  load: () => JSON.parse(sessionStorage.getItem(KEY) ?? "{}"),
  save: (values) => sessionStorage.setItem(KEY, JSON.stringify(values)),
};

function App() {
  const [said, setSaid] = useState<string | null>(null);
  return (
    <>
      <p className="said">{question}</p>
      <AgentCanvas
        text={reply}
        active={said === null}
        onSay={setSaid}
        store={store}
        terminal={shell}
      />
      {said !== null && <p className="said">{said}</p>}
    </>
  );
}

createRoot(document.querySelector("#app")!).render(<App />);
