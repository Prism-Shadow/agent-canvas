/** AgentCanvas for a page without React: `mount` a reply in an element and hand it the text. */
import { createRoot } from "react-dom/client";
import { AgentCanvas } from "../react/index.js";
import type { AgentCanvasProps } from "../react/index.js";

export type MountOptions = Omit<AgentCanvasProps, "text" | "streaming" | "markdown">;

export interface Mounted {
  /** The reply so far. `streaming` says that more follows. */
  update(text: string, streaming?: boolean): void;
  /** Changes some of the options. */
  set(options: MountOptions): void;
  unmount(): void;
}

export function mount(element: Element, options: MountOptions = {}): Mounted {
  const root = createRoot(element);
  let props: AgentCanvasProps = { ...options, text: "" };
  const draw = () => root.render(<AgentCanvas {...props} />);
  return {
    update(text, streaming = false) {
      props = { ...props, text, streaming };
      draw();
    },
    set(next) {
      props = { ...props, ...next };
      draw();
    },
    unmount: () => root.unmount(),
  };
}
