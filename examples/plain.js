// All a page needs: an element, the style and the text so far.
import { mount } from "@prismshadow/agent-canvas/dom";
import "@prismshadow/agent-canvas/style.css";
import { play } from "./stream.js";

// ?reply=bill plays another of the recordings in ./replies.
const replies = import.meta.glob("./replies/*.json", { import: "default" });
const name = new URLSearchParams(location.search).get("reply") ?? "signups";
const recording = await replies[`./replies/${name}.json`]();
document.querySelector("#question").textContent = recording.question;

const canvas = mount(document.querySelector("#reply"), {
  lang: name.endsWith("-zh") ? "zh" : "en",
});
void play(recording, canvas.update);
