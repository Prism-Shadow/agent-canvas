// All a page needs: an element, the style and the text so far.
import { mount } from "@prismshadow/agent-canvas/dom";
import "@prismshadow/agent-canvas/style.css";
import reply from "./replies/savings.md?raw";
import { play } from "./stream.js";

const canvas = mount(document.querySelector("#reply"));
void play(reply, canvas.update);
