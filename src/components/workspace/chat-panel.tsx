"use client";

import { useEffect, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { Icon } from "@/components/icons";
import { Markdown } from "@/components/markdown";
import type { Proposal } from "@/lib/types";

const suggestions = [
  "Compare the three Ethiopian Airlines briefs.",
  "What is on my shortlist, and why?",
  "Summarise EAG-01 in five bullets.",
  "Which briefs mention predictive maintenance?",
];

export function ChatPanel({
  open,
  challengeCode,
  proposals,
  onClose,
  onConfirmProposal,
  onDismissProposal,
}: {
  open: boolean;
  challengeCode?: string;
  proposals: Proposal[];
  onClose: () => void;
  onConfirmProposal: (id: string) => Promise<void>;
  onDismissProposal: (id: string) => Promise<void>;
}) {
  const [input, setInput] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const { messages, sendMessage, status, stop, error, clearError } = useChat({
    transport: new DefaultChatTransport({ api: "/api/chat" }),
  });

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages, status]);

  if (!open) return null;

  const busy = status === "submitted" || status === "streaming";

  function send(text: string) {
    const value = text.trim();
    if (!value || busy) return;
    clearError();
    setInput("");
    void sendMessage({ text: value }, { body: challengeCode ? { challengeCode } : {} });
  }

  return (
    <aside className="chat-panel" aria-label="Review agent">
      <div className="chat-head">
        <div>
          <strong>Review agent</strong>
          <span>{challengeCode ? `Context: ${challengeCode}` : "Whole workspace"}</span>
        </div>
        <button className="icon-button" type="button" aria-label="Close chat" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>

      <div className="chat-messages" aria-live="polite">
        {messages.length === 0 ? (
          <div className="chat-empty">
            <Icon name="spark" />
            <p>
              Ask about the briefs, your notes, or the shortlist. Writes are proposed first — you confirm them before
              anything changes.
            </p>
            <div className="chat-suggestions">
              {suggestions.map((suggestion) => (
                <button type="button" key={suggestion} onClick={() => send(suggestion)}>
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {messages.map((message) => (
          <ChatMessage
            key={message.id}
            message={message}
            proposals={proposals}
            onConfirm={onConfirmProposal}
            onDismiss={onDismissProposal}
          />
        ))}

        {busy ? <div className="chat-tool">Working…</div> : null}
        {error ? (
          <div className="chat-error">
            {error.message || "The agent is unavailable right now."}
            <button className="text-button" type="button" onClick={() => clearError()}>
              Dismiss
            </button>
          </div>
        ) : null}
        <div ref={bottom} />
      </div>

      <form
        className="chat-composer"
        onSubmit={(event) => {
          event.preventDefault();
          send(input);
        }}
      >
        <textarea
          aria-label="Message the review agent"
          placeholder="Ask about a brief, your notes, or the shortlist…"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              send(input);
            }
          }}
        />
        <div className="chat-composer-foot">
          <span>Enter to send · Shift+Enter for a new line</span>
          {busy ? (
            <button className="button small" type="button" onClick={stop}>
              Stop
            </button>
          ) : (
            <button className="button small primary" type="submit" disabled={!input.trim()}>
              <Icon name="send" size={14} /> Send
            </button>
          )}
        </div>
      </form>
    </aside>
  );
}

function ChatMessage({
  message,
  proposals,
  onConfirm,
  onDismiss,
}: {
  message: UIMessage;
  proposals: Proposal[];
  onConfirm: (id: string) => Promise<void>;
  onDismiss: (id: string) => Promise<void>;
}) {
  return (
    <div className={`chat-message ${message.role}`}>
      <span className="who">{message.role === "user" ? "You" : "Agent"}</span>
      {message.parts.map((part: any, index) => {
        if (part.type === "text") {
          return (
            <div className="body" key={index}>
              <Markdown text={part.text} />
            </div>
          );
        }
        if (part.type === "tool-propose_changes") {
          const proposal = part.output?.proposal as Proposal | undefined;
          const settled = proposal ? proposals.find((item) => item.id === proposal.id) : undefined;
          return (
            <ProposalCard
              key={index}
              label={proposal?.summary || part.input?.summary || "Proposed workspace change"}
              proposalId={proposal?.id}
              status={settled?.status}
              state={part.state}
              onConfirm={onConfirm}
              onDismiss={onDismiss}
            />
          );
        }
        if (part.type?.startsWith("tool-")) {
          return (
            <div className="chat-tool" key={index}>
              <strong>{part.type.slice(5)}</strong>
              {" · "}
              {part.state === "output-available" ? "done" : part.state === "output-error" ? "failed" : "running"}
            </div>
          );
        }
        return null;
      })}
    </div>
  );
}

function ProposalCard({
  label,
  proposalId,
  status,
  state,
  onConfirm,
  onDismiss,
}: {
  label: string;
  proposalId?: string;
  status?: Proposal["status"];
  state: string;
  onConfirm: (id: string) => Promise<void>;
  onDismiss: (id: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="chat-proposal">
      <strong>Proposed change</strong>
      <p>{label}</p>
      {proposalId ? (
        status === "applied" ? (
          <p>Applied to the workspace.</p>
        ) : status === "dismissed" ? (
          <p>Dismissed.</p>
        ) : (
          <div className="proposal-actions">
            <button
              className="button small primary"
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onConfirm(proposalId);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Apply
            </button>
            <button
              className="button small"
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onDismiss(proposalId);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Dismiss
            </button>
          </div>
        )
      ) : (
        <p>{state === "output-error" ? "The proposal could not be created." : "Creating the proposal…"}</p>
      )}
    </div>
  );
}
