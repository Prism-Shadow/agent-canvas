// All a page needs: an element, the style and the text so far.
import { mount } from "@prismshadow/agent-canvas/dom";
import "@prismshadow/agent-canvas/style.css";
import { play } from "./stream.js";

// ?reply=trip-zh plays another of the files in ./replies.
const replies = import.meta.glob("./replies/*.md", { query: "?raw", import: "default" });
const name = new URLSearchParams(location.search).get("reply") ?? "savings";
const reply = await replies[`./replies/${name}.md`]();

const canvas = mount(document.querySelector("#reply"), {
  lang: name.endsWith("-zh") ? "zh" : "en",
  onSay: (answer) => alert(answer),
});
void play(reply, canvas.update);
