/** A reply of an Agent in the PenguinHarness Web App: AgentCanvas between the app and its Markdown. */
import { createContext, useContext, useMemo } from "react";
import type { ReactElement } from "react";
import { toText } from "@prismshadow/agent-canvas";
import { AgentCanvas } from "@prismshadow/agent-canvas/react";
import type { MarkdownProps } from "@prismshadow/agent-canvas/react";
import look from "@prismshadow/agent-canvas/style.css";
import { Md } from "@prismshadow/penguin-ui";
import { keptFor } from "./kept";
import theme from "./theme.css";

/** Text that arrived together: where it starts in the reply, and when it came. */
interface Arrival {
  start: number;
  at: number;
}

/** What the app hands to whoever draws its replies (its slot `ChatModule.replyRenderers`). */
export interface ReplyBodyProps {
  text: string;
  streaming: boolean;
  arrivals?: readonly Arrival[];
  lang: string;
  /** The same for this reply on every visit; empty for one that has no name. */
  replyKey: string;
  canAnswer: boolean;
  /** Puts text into the message box. */
  fill: (text: string) => void;
}

const Reply = createContext<{ text: string; arrivals: readonly Arrival[] }>({
  text: "",
  arrivals: [],
});

/** The app's Markdown. New words fade in where they are the reply's own; a block's text is not. */
function Markdown({ text, streaming }: MarkdownProps): ReactElement {
  const reply = useContext(Reply);
  const at = reply.arrivals.length === 0 ? -1 : reply.text.lastIndexOf(text);
  const arrivals =
    at < 0
      ? []
      : reply.arrivals.flatMap((each, i) => {
          const end = reply.arrivals[i + 1]?.start ?? reply.text.length;
          return end > at && each.start < at + text.length
            ? [{ ...each, start: Math.max(0, each.start - at) }]
            : [];
        });
  return (
    <div className="md-body md-body-flush">
      <Md text={text} streaming={streaming} arrivals={arrivals} />
    </div>
  );
}

const NONE: readonly Arrival[] = [];

function Body(props: ReplyBodyProps): ReactElement {
  const { text, streaming, arrivals = NONE, lang, replyKey, canAnswer, fill } = props;
  const reply = useMemo(() => ({ text, arrivals }), [text, arrivals]);
  const store = useMemo(() => (replyKey === "" ? {} : { store: keptFor(replyKey) }), [replyKey]);
  return (
    <Reply.Provider value={reply}>
      <style href="agent-canvas" precedence="default">
        {look + theme}
      </style>
      <AgentCanvas
        text={text}
        streaming={streaming}
        active={canAnswer}
        onSay={fill}
        lang={lang}
        markdown={Markdown}
        {...store}
      />
    </Reply.Provider>
  );
}

export const replies = {
  Body,
  plain: (text: string, lang: string): string => toText(text, { lang }),
};
