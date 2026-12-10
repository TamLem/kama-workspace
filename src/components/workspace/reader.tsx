"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { Markdown, MarkdownEditor, Paragraphs } from "@/components/markdown";
import type { Challenge, ChallengeRecord, Comment, Proposal, Resource, Status } from "@/lib/types";
import { statusLabels } from "@/lib/types";
import type { ChallengeSummary } from "@/lib/queries";

export type ReaderTab = "brief" | "comments" | "notes" | "information";

const tabs: Array<{ id: ReaderTab; label: string; icon: IconName }> = [
  { id: "brief", label: "Full brief", icon: "file" },
  { id: "comments", label: "Comments", icon: "comment" },
  { id: "notes", label: "Notes", icon: "note" },
  { id: "information", label: "Information", icon: "link" },
];

const sectionIcons: IconName[] = ["file", "target", "check", "building", "clock"];
const sectionLabels = ["Context", "Outcome", "Requirements", "Support", "Timeline"];

export type ReaderActions = {
  onStatus: (status: Status) => void;
  onToggleList: (field: "longlisted" | "shortlisted") => void;
  onAddTag: (tag: string) => void;
  onRemoveTag: (tag: string) => void;
  onSaveNote: (notes: string) => Promise<void>;
  onAddComment: (text: string) => Promise<boolean>;
  onUpdateComment: (id: string, text: string) => Promise<boolean>;
  onDeleteComment: (id: string) => void;
  onOpenReference: (resource?: Resource) => void;
  onDeleteReference: (id: string) => void;
  onConfirmProposal: (id: string) => void;
  onDismissProposal: (id: string) => void;
};

export function Reader({
  challenge,
  record,
  items,
  index,
  tab,
  knownTags,
  proposals,
  mobileVisible,
  onTab,
  onSelect,
  onBack,
  actions,
}: {
  challenge: Challenge;
  record: ChallengeRecord;
  items: ChallengeSummary[];
  index: number;
  tab: ReaderTab;
  knownTags: string[];
  proposals: Proposal[];
  mobileVisible: boolean;
  onTab: (tab: ReaderTab) => void;
  onSelect: (id: string) => void;
  onBack: () => void;
  actions: ReaderActions;
}) {
  return (
    <section className={`reader ${mobileVisible ? "mobile-visible" : ""}`} aria-label="Selected challenge" tabIndex={-1}>
      <div className="reader-top">
        <button className="mobile-back" type="button" onClick={onBack}>
          <Icon name="previous" size={15} /> Challenge list
        </button>
        <div className="reader-meta">
          <div className="reader-code">
            <strong>{challenge.code}</strong>
            <span className="sector-pill">{challenge.sector}</span>
          </div>
          <div className="reader-controls">
            <span>
              {index + 1} of {items.length}
            </span>
            <button
              className="icon-button"
              type="button"
              aria-label="Previous challenge"
              disabled={index <= 0}
              onClick={() => onSelect(items[index - 1].id)}
            >
              <Icon name="previous" size={15} />
            </button>
            <button
              className="icon-button"
              type="button"
              aria-label="Next challenge"
              disabled={index >= items.length - 1}
              onClick={() => onSelect(items[index + 1].id)}
            >
              <Icon name="next" size={15} />
            </button>
          </div>
        </div>
        <h2>{challenge.title}</h2>
        <p className="enterprise-subtitle">
          <Icon name="building" size={14} /> {challenge.enterprise}
        </p>
        <div className="review-actions">
          <div className="review-primary">
            <button
              className={`button small ${record.shortlisted ? "selected" : "primary"}`}
              type="button"
              aria-pressed={record.shortlisted}
              onClick={() => actions.onToggleList("shortlisted")}
            >
              <Icon name="bookmark" size={14} />
              {record.shortlisted ? "Shortlisted" : "Add to shortlist"}
            </button>
            <button
              className={`button small ${record.longlisted ? "selected" : ""}`}
              type="button"
              aria-pressed={record.longlisted}
              onClick={() => actions.onToggleList("longlisted")}
            >
              <Icon name="flag" size={14} />
              {record.longlisted ? "Flagged for longlist" : "Flag for longlist"}
            </button>
          </div>
          <select
            aria-label="Review status"
            value={record.status}
            onChange={(event) => actions.onStatus(event.target.value as Status)}
          >
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <a className="source-link" href={challenge.sourceUrl} target="_blank" rel="noreferrer">
            <Icon name="link" size={15} /> Source brief
          </a>
        </div>
        <TagRow record={record} knownTags={knownTags} onAdd={actions.onAddTag} onRemove={actions.onRemoveTag} />
        <div className="reader-tabs" role="tablist" aria-label="Challenge detail">
          {tabs.map((item) => {
            const count = item.id === "comments" ? record.comments.length : item.id === "information" ? record.resources.length : 0;
            return (
              <button
                className={`tab ${tab === item.id ? "active" : ""}`}
                id={`tab-${item.id}`}
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                aria-controls="detail-panel"
                onClick={() => onTab(item.id)}
              >
                <Icon name={item.icon} />
                {item.label}
                {count ? <span className="tab-count">{count}</span> : null}
              </button>
            );
          })}
        </div>
      </div>
      <div className="detail-panel" id="detail-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {proposals.length ? (
          <div className="proposal-banner" role="status">
            <Icon name="spark" />
            <div>
              <strong>
                {proposals.length} proposed {proposals.length === 1 ? "change" : "changes"} waiting
              </strong>
              {proposals.map((proposal) => (
                <div key={proposal.id}>
                  <p>{proposal.summary}</p>
                  <div className="proposal-actions">
                    <button className="button small primary" type="button" onClick={() => actions.onConfirmProposal(proposal.id)}>
                      Apply change
                    </button>
                    <button className="button small" type="button" onClick={() => actions.onDismissProposal(proposal.id)}>
                      Dismiss
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
        {tab === "brief" ? <BriefPane challenge={challenge} /> : null}
        {tab === "notes" ? <NotesPane challengeId={challenge.id} record={record} onSave={actions.onSaveNote} /> : null}
        {tab === "comments" ? (
          <CommentsPane
            challengeId={challenge.id}
            record={record}
            onAdd={actions.onAddComment}
            onUpdate={actions.onUpdateComment}
            onDelete={actions.onDeleteComment}
          />
        ) : null}
        {tab === "information" ? (
          <InformationPane
            resources={record.resources}
            onOpen={actions.onOpenReference}
            onDelete={actions.onDeleteReference}
          />
        ) : null}
      </div>
    </section>
  );
}

function TagRow({
  record,
  knownTags,
  onAdd,
  onRemove,
}: {
  record: ChallengeRecord;
  knownTags: string[];
  onAdd: (tag: string) => void;
  onRemove: (tag: string) => void;
}) {
  const [value, setValue] = useState("");
  return (
    <div className="tags-row">
      <span className="tags-icon">
        <Icon name="tag" />
      </span>
      {record.tags.map((tag) => (
        <span className="tag-pill" key={tag}>
          {tag}
          <button type="button" aria-label={`Remove tag ${tag}`} onClick={() => onRemove(tag)}>
            ×
          </button>
        </span>
      ))}
      <form
        className="tag-entry"
        onSubmit={(event) => {
          event.preventDefault();
          onAdd(value);
          setValue("");
        }}
      >
        <input
          aria-label="Add a tag"
          list="known-tags"
          maxLength={40}
          placeholder="Add a tag…"
          autoComplete="off"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <button type="submit" aria-label="Add tag">
          Add
        </button>
        <datalist id="known-tags">
          {knownTags.map((tag) => (
            <option value={tag} key={tag} />
          ))}
        </datalist>
      </form>
    </div>
  );
}

function BriefPane({ challenge }: { challenge: Challenge }) {
  return (
    <article className="brief-content">
      <p className="brief-question">{challenge.question}</p>
      <p className="brief-summary">{challenge.summary}</p>
      <nav className="section-nav" aria-label="Brief sections">
        {challenge.sections.map((section, index) => (
          <a href={`#reader-section-${index}`} key={section.heading}>
            {sectionLabels[index] ?? section.heading}
          </a>
        ))}
      </nav>
      {challenge.sections.map((section, index) => (
        <section className="brief-section" id={`reader-section-${index}`} key={section.heading}>
          <h3>
            <Icon name={sectionIcons[index] ?? "file"} />
            {section.heading}
          </h3>
          <Paragraphs text={section.text} />
        </section>
      ))}
      <p className="source-note">
        Full published web brief · Saved on 28 November 2026.
        <br />
        Source:{" "}
        <a href={challenge.sourceUrl} target="_blank" rel="noreferrer">
          KAMA Ethiopia
        </a>
        . Your notes are kept separately. Check the source for later changes.
      </p>
    </article>
  );
}

function NotesPane({
  challengeId,
  record,
  onSave,
}: {
  challengeId: string;
  record: ChallengeRecord;
  onSave: (notes: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState(record.notes);
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [editorEpoch, setEditorEpoch] = useState(0);
  const serverNotesRef = useRef(record.notes);
  const draftRef = useRef(record.notes);
  const savedRef = useRef<string | null>(null);
  const dirty = draft !== record.notes;
  draftRef.current = draft;

  useEffect(() => {
    const previous = serverNotesRef.current;
    serverNotesRef.current = record.notes;

    if (record.notes === savedRef.current) {
      savedRef.current = null;
      return;
    }
    if (draftRef.current === previous) {
      // No unsaved draft: accept the new server value and remount the editor.
      setDraft(record.notes);
      setEditorEpoch((value) => value + 1);
      setStatus("");
    } else if (record.notes !== previous) {
      setStatus("This note changed elsewhere. Your draft is kept.");
    }
  }, [record.notes]);

  useEffect(() => {
    serverNotesRef.current = record.notes;
    draftRef.current = record.notes;
    savedRef.current = null;
    setDraft(record.notes);
    setEditorEpoch((value) => value + 1);
    setStatus("");
  }, [challengeId]);

  return (
    <>
      <div className="panel-heading">
        <h3>Your working notes</h3>
        <button
          className="button small primary"
          type="button"
          disabled={!dirty || saving}
          onClick={async () => {
            setSaving(true);
            savedRef.current = draft;
            try {
              await onSave(draft);
              setStatus("Note saved.");
            } catch (error) {
              savedRef.current = null;
              setStatus(error instanceof Error ? error.message : "Could not save the note.");
            } finally {
              setSaving(false);
            }
          }}
        >
          {saving ? "Saving…" : "Save note"}
        </button>
      </div>
      <MarkdownEditor
        key={`${challengeId}-notes-${editorEpoch}`}
        label="Working notes"
        value={record.notes}
        placeholder="Add your working notes…"
        limit={100_000}
        allowPreview
        initialMode={record.notes.trim() ? "split" : "visual"}
        onChange={setDraft}
      />
      <p className="notes-caption" role="status">
        {status || (dirty ? "Unsaved changes." : "Saved to the workspace.")}
      </p>
    </>
  );
}

function CommentsPane({
  challengeId,
  record,
  onAdd,
  onUpdate,
  onDelete,
}: {
  challengeId: string;
  record: ChallengeRecord;
  onAdd: (text: string) => Promise<boolean>;
  onUpdate: (id: string, text: string) => Promise<boolean>;
  onDelete: (id: string) => void;
}) {
  const draftKey = `kama:comment-draft:${challengeId}`;
  const [draft, setDraft] = useState("");
  const [editorEpoch, setEditorEpoch] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const comments = useMemo(() => record.comments.slice().reverse(), [record.comments]);

  useEffect(() => {
    setDraft(window.localStorage.getItem(draftKey) ?? record.commentDraft ?? "");
    setEditing(null);
  }, [draftKey, record.commentDraft]);

  useEffect(() => {
    window.localStorage.setItem(draftKey, draft);
  }, [draftKey, draft]);

  return (
    <>
      <div className="panel-heading">
        <h3>Comments</h3>
      </div>
      <p className="panel-description">Record a thought or a decision as you review this challenge.</p>
      <form
        className="comment-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!draft.trim()) return;
          const ok = await onAdd(draft);
          if (ok) {
            setDraft("");
            setEditorEpoch((value) => value + 1);
          }
        }}
      >
        <MarkdownEditor
          key={`${challengeId}-comment-new-${editorEpoch}`}
          label="New comment"
          value={draft}
          placeholder="Add a comment…"
          limit={20_000}
          onChange={setDraft}
        />
        <div className="comment-form-footer">
          <span>Only saved in this workspace.</span>
          <button className="button small primary" type="submit" disabled={!draft.trim()}>
            Add comment
          </button>
        </div>
      </form>

      {comments.length ? (
        comments.map((comment) =>
          editing === comment.id ? (
            <article className="comment" key={comment.id}>
              <form
                onSubmit={async (event) => {
                  event.preventDefault();
                  if (!editText.trim()) return;
                  const ok = await onUpdate(comment.id, editText);
                  if (ok) setEditing(null);
                }}
              >
                <MarkdownEditor
                  key={`${comment.id}-edit`}
                  label="Edit comment text"
                  value={comment.text}
                  placeholder="Edit this comment…"
                  limit={20_000}
                  onChange={setEditText}
                />
                <div className="proposal-actions" style={{ marginTop: 8 }}>
                  <button className="button small primary" type="submit" disabled={!editText.trim()}>
                    Save changes
                  </button>
                  <button className="button small" type="button" onClick={() => setEditing(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            </article>
          ) : (
            <CommentCard
              comment={comment}
              expanded={expanded.has(comment.id)}
              key={comment.id}
              onToggle={() =>
                setExpanded((current) => {
                  const next = new Set(current);
                  if (next.has(comment.id)) next.delete(comment.id);
                  else next.add(comment.id);
                  return next;
                })
              }
              onEdit={() => {
                setEditing(comment.id);
                setEditText(comment.text);
              }}
              onDelete={() => onDelete(comment.id)}
            />
          ),
        )
      ) : (
        <div className="inline-empty">
          <Icon name="comment" />
          No comments yet.
          <br />
          Add the first comment above.
        </div>
      )}
    </>
  );
}

function CommentCard({
  comment,
  expanded,
  onToggle,
  onEdit,
  onDelete,
}: {
  comment: Comment;
  expanded: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const long = comment.text.length > 420;
  return (
    <article className="comment">
      <div className="comment-header">
        <span className="avatar">ME</span>
        <span className="comment-author">You</span>
        <time className="comment-time" dateTime={comment.createdAt}>
          {formatDate(comment.createdAt)}
        </time>
        <div className="comment-tools">
          <button className="icon-button" type="button" aria-label="Edit comment" onClick={onEdit}>
            <Icon name="edit" />
          </button>
          <button className="icon-button" type="button" aria-label="Delete comment" onClick={onDelete}>
            <Icon name="trash" />
          </button>
        </div>
      </div>
      <div className={`comment-frame ${long && !expanded ? "collapsed" : ""}`}>
        <Markdown text={comment.text} />
      </div>
      {long ? (
        <button className="text-button comment-disclosure" type="button" aria-expanded={expanded} onClick={onToggle}>
          {expanded ? "Show less" : "Show more"}
        </button>
      ) : null}
    </article>
  );
}

function InformationPane({
  resources,
  onOpen,
  onDelete,
}: {
  resources: Resource[];
  onOpen: (resource?: Resource) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <>
      <div className="panel-heading">
        <h3>Additional information</h3>
        <button className="button small primary" type="button" onClick={() => onOpen()}>
          <Icon name="plus" size={14} /> Add information
        </button>
      </div>
      <p className="panel-description">Keep research, useful links, and supporting details with this challenge.</p>
      {resources.length ? (
        resources.map((resource) => (
          <article className="info-item" key={resource.id}>
            <div className="info-item-header">
              <h4>{resource.title}</h4>
              <div className="comment-tools">
                <button className="icon-button" type="button" aria-label={`Edit ${resource.title}`} onClick={() => onOpen(resource)}>
                  <Icon name="edit" />
                </button>
                <button className="icon-button" type="button" aria-label={`Delete ${resource.title}`} onClick={() => onDelete(resource.id)}>
                  <Icon name="trash" />
                </button>
              </div>
            </div>
            {resource.url ? (
              <a href={safeUrl(resource.url)} target="_blank" rel="noreferrer">
                {resource.url}
              </a>
            ) : null}
            {resource.detail ? <Markdown text={resource.detail} /> : null}
          </article>
        ))
      ) : (
        <div className="inline-empty">
          <Icon name="link" />
          No added information yet.
          <br />
          Add a reference, a finding, or an idea.
        </div>
      )}
    </>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Saved comment";
  return date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function safeUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "#";
  } catch {
    return "#";
  }
}
