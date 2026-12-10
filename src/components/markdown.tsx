"use client";

import { useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { mountMarkdownEditor } from "@/lib/markdown-editor";

export function Markdown({ text, className = "" }: { text: string; className?: string }) {
  return (
    <div className={`markdown-body ${className}`.trim()}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noreferrer noopener">
              {children}
            </a>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

export function Paragraphs({ text }: { text: string }) {
  return (
    <div className="brief-prose">
      {text
        .split(/\n{2,}/)
        .filter((paragraph) => paragraph.trim())
        .map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
    </div>
  );
}

type EditorProps = {
  label: string;
  value: string;
  placeholder?: string;
  limit?: number;
  initialMode?: "visual" | "source";
  size?: "default" | "large";
  onChange: (value: string) => void;
};

export function MarkdownEditor({ label, value, placeholder, limit, initialMode, size = "default", onChange }: EditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;

  useEffect(() => {
    if (!host.current) return;
    const editor = mountMarkdownEditor(host.current, {
      label,
      value,
      placeholder,
      limit,
      initialMode,
      onChange: (next) => changeRef.current(next),
    });
    return () => editor.destroy();
    // The parent remounts the editor with a key when the target changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div className={`markdown-host ${size === "large" ? "markdown-host-large" : ""}`.trim()} ref={host} />;
}
