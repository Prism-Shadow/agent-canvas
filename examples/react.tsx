/** A conversation in React: the reader's answers go into the message box, and he sends them. */
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { AgentCanvas } from "@prismshadow/agent-canvas/react";
import "@prismshadow/agent-canvas/style.css";
import reply from "./replies/gift.json";
import { play } from "./stream.js";

function App() {
  const [text, setText] = useState("");
  const [streaming, setStreaming] = useState(true);
  const [draft, setDraft] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);

  useEffect(() => {
    void play(reply, (soFar, more) => {
      setText(soFar);
      setStreaming(more);
    });
  }, []);

  useEffect(() => scrollTo(0, document.body.scrollHeight), [answer]);

  return (
    <>
      <p className="said">{reply.question}</p>
      <AgentCanvas text={text} streaming={streaming} active={answer === null} onSay={setDraft} />
      {answer !== null && <p className="said">{answer}</p>}
      <form
        className="composer"
        onSubmit={(event) => {
          event.preventDefault();
          if (draft.trim() !== "") setAnswer(draft);
          setDraft("");
        }}
      >
        <textarea
          aria-label="Message"
          rows={draft.split("\n").length}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button type="submit">Send</button>
      </form>
    </>
  );
}

createRoot(document.querySelector("#app")!).render(<App />);
