"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiClient } from "@/lib/api";
import { catalog, recordFor } from "@/lib/catalog";
import { listChallenges, type ChallengeView, type ChallengeSummary } from "@/lib/queries";
import type { Catalog, Challenge, Resource, Status, Workspace } from "@/lib/types";
import { statusLabels } from "@/lib/types";
import { workspaceStats } from "@/lib/workspace";
import { Icon } from "@/components/icons";
import { MarkdownEditor } from "@/components/markdown";
import { ChallengeList } from "./challenge-list";
import { ChatPanel } from "./chat-panel";
import { Reader, type ReaderActions, type ReaderTab } from "./reader";
import { WorkspaceSidebar } from "./sidebar";

type SaveState = "saved" | "saving" | "error";
type SyncState = "live" | "syncing" | "offline";

type ApiResponse = { data: any; error: { message?: string } | null };

const viewTitles: Record<ChallengeView, string> = {
  all: "All challenges",
  longlist: "Your longlist",
  shortlist: "Your shortlist",
  reviewed: "Reviewed challenges",
  passed: "Passed challenges",
};

export function WorkspaceApp({
  initialWorkspace,
  viewerEmail,
  agentConfigured,
}: {
  initialWorkspace: Workspace;
  viewerEmail: string;
  agentConfigured: boolean;
}) {
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [view, setView] = useState<ChallengeView>("all");
  const [enterprise, setEnterprise] = useState("");
  const [statusFilter, setStatusFilter] = useState<Status | "">("");
  const [tagFilter, setTagFilter] = useState("");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(catalog.challenges[0].id);
  const [tab, setTab] = useState<ReaderTab>("brief");
  const [mobileView, setMobileView] = useState<"list" | "reader">("list");
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [syncState, setSyncState] = useState<SyncState>("live");
  const [toast, setToast] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [reference, setReference] = useState<{ open: boolean; resource?: Resource }>({ open: false });
  const [importOpen, setImportOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const revisionRef = useRef(initialWorkspace.revision);

  const items = useMemo(
    () =>
      listChallenges(workspace, {
        view,
        enterprise: enterprise || undefined,
        status: statusFilter || undefined,
        tag: tagFilter || undefined,
        query: query || undefined,
      }),
    [workspace, view, enterprise, statusFilter, tagFilter, query],
  );

  const stats = useMemo(() => workspaceStats(workspace, catalog.challenges.length), [workspace]);
  const selected: Challenge | undefined =
    catalog.challenges.find((challenge) => challenge.id === selectedId) ??
    (items[0] ? catalog.challenges.find((challenge) => challenge.id === items[0].id) : undefined);
  const selectedItem = selected ? items.find((item) => item.id === selected.id) : undefined;
  const index = selectedItem ? items.findIndex((item) => item.id === selectedItem.id) : 0;
  const record = selected ? recordFor(workspace, selected.id) : undefined;
  const pendingProposals = workspace.proposals.filter((proposal) => proposal.status === "pending");
  const pendingByChallenge = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const proposal of pendingProposals) {
      counts[proposal.challengeId] = (counts[proposal.challengeId] ?? 0) + 1;
    }
    return counts;
  }, [pendingProposals]);
  const selectedProposals = selected
    ? pendingProposals.filter((proposal) => proposal.challengeId === selected.id)
    : [];

  const knownTags = useMemo(() => {
    const tags = new Set<string>();
    Object.values(workspace.challenges).forEach((entry) => entry.tags.forEach((tag) => tags.add(tag)));
    return [...tags].sort((a, b) => a.localeCompare(b));
  }, [workspace]);

  const select = useCallback((id: string) => {
    setSelectedId(id);
    setTab("brief");
    setMobileView("reader");
    window.history.replaceState(null, "", `#${id}`);
  }, []);

  useEffect(() => {
    function applyHash() {
      const id = window.location.hash.slice(1);
      if (id && catalog.challenges.some((challenge) => challenge.id === id)) {
        setSelectedId(id);
        setMobileView("reader");
      }
    }
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  useEffect(() => {
    if (!selected && items.length) select(items[0].id);
  }, [items, selected, select]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (
        event.key === "/" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !(event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable=true], dialog"))
      ) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    revisionRef.current = Math.max(revisionRef.current, workspace.revision);
  }, [workspace.revision]);

  // The workspace is written by three callers: this tab, the chat agent, and
  // external MCP agents. Poll a cheap revision endpoint and pull the full state
  // only when another writer moved it.
  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let inFlight = false;

    function schedule() {
      if (!cancelled) timer = window.setTimeout(sync, 2500);
    }

    async function sync() {
      if (cancelled || inFlight) return;
      if (document.visibilityState === "hidden") {
        schedule();
        return;
      }
      inFlight = true;
      try {
        const current = await (apiClient.workspace.revision.get() as Promise<ApiResponse>);
        if (current.error) {
          setSyncState("offline");
          return;
        }
        const revision = Number(current.data?.revision ?? 0);
        if (revision > revisionRef.current) {
          setSyncState("syncing");
          const latest = await (apiClient.workspace.get() as Promise<ApiResponse>);
          if (latest.error || !latest.data?.workspace) {
            setSyncState("offline");
            return;
          }
          applyWorkspace(latest.data.workspace as Workspace);
          setSyncState("live");
          setToast("Workspace updated by an agent.");
        } else {
          setSyncState("live");
        }
      } catch {
        setSyncState("offline");
      } finally {
        inFlight = false;
        schedule();
      }
    }

    function onVisibilityChange() {
      if (document.visibilityState === "visible") {
        window.clearTimeout(timer);
        void sync();
      }
    }

    document.addEventListener("visibilitychange", onVisibilityChange);
    schedule();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
    // The poll only needs the stable setters and the API client.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyWorkspace(next: Workspace) {
    revisionRef.current = Math.max(revisionRef.current, next.revision);
    setWorkspace((previous) => (next.revision >= previous.revision ? next : previous));
  }

  async function run(request: Promise<ApiResponse>, success?: string) {
    setSaveState("saving");
    try {
      const { data, error } = await (request as Promise<ApiResponse>);
      if (error) {
        setSaveState("error");
        setToast(error.message || "The workspace could not be saved.");
        return null;
      }
      if (data?.workspace) {
        applyWorkspace(data.workspace as Workspace);
      } else {
        const latest = await (apiClient.workspace.get() as Promise<ApiResponse>);
        if (latest.data?.workspace) applyWorkspace(latest.data.workspace as Workspace);
      }
      setSaveState("saved");
      if (success) setToast(success);
      return data;
    } catch (error) {
      setSaveState("error");
      setToast(error instanceof Error ? error.message : "The workspace could not be saved.");
      return null;
    }
  }

  async function setStatus(status: Status) {
    if (!selected) return;
    await run(apiClient.workspace.status.post({ body: { challenge: selected.id, status } }), `Status set to ${statusLabels[status]}.`);
  }

  async function toggleList(id: string, field: "longlisted" | "shortlisted") {
    const current = recordFor(workspace, id);
    const value = !current[field];
    await run(
      apiClient.workspace.lists.post({
        body: field === "longlisted" ? { challenge: id, longlisted: value } : { challenge: id, shortlisted: value },
      }),
      value ? (field === "longlisted" ? "Added to longlist." : "Added to shortlist.") : "Removed from list.",
    );
  }

  async function addTag(tag: string) {
    if (!selected) return;
    const value = tag.trim();
    if (!value) return;
    if (recordFor(workspace, selected.id).tags.some((item) => item.toLowerCase() === value.toLowerCase())) {
      setToast("This tag is already added.");
      return;
    }
    await run(apiClient.workspace.tags.post({ body: { challenge: selected.id, add: [value] } }));
  }

  async function removeTag(tag: string) {
    if (!selected) return;
    await run(apiClient.workspace.tags.post({ body: { challenge: selected.id, remove: [tag] } }));
  }

  async function saveNote(notes: string) {
    if (!selected) return;
    const result = await run(apiClient.workspace.notes.post({ body: { challenge: selected.id, notes } }));
    if (!result) throw new Error("Could not save the note.");
  }

  async function addComment(text: string) {
    if (!selected) return false;
    const result = await run(
      apiClient.workspace.comments.post({ body: { challenge: selected.id, action: "add", text } }),
      "Comment added.",
    );
    return Boolean(result);
  }

  async function updateComment(id: string, text: string) {
    if (!selected) return false;
    const result = await run(
      apiClient.workspace.comments.post({ body: { challenge: selected.id, action: "update", commentId: id, text } }),
      "Comment updated.",
    );
    return Boolean(result);
  }

  async function deleteComment(id: string) {
    if (!selected) return;
    if (!window.confirm("Delete this comment?")) return;
    await run(
      apiClient.workspace.comments.post({ body: { challenge: selected.id, action: "delete", commentId: id } }),
      "Comment removed.",
    );
  }

  async function saveReference(input: { title: string; url: string; detail: string }, id?: string) {
    if (!selected) return false;
    const result = await run(
      apiClient.workspace.references.post({
        body: {
          challenge: selected.id,
          action: id ? "update" : "add",
          referenceId: id,
          title: input.title,
          url: input.url,
          detail: input.detail,
        },
      }),
      id ? "Reference updated." : "Reference added.",
    );
    return Boolean(result);
  }

  async function deleteReference(id: string) {
    if (!selected) return;
    if (!window.confirm("Delete this reference?")) return;
    await run(
      apiClient.workspace.references.post({ body: { challenge: selected.id, action: "delete", referenceId: id } }),
      "Reference removed.",
    );
  }

  async function confirmProposal(id: string) {
    await run(apiClient.workspace.proposals.$params({ id }).confirm.post(), "Proposed change applied.");
  }

  async function dismissProposal(id: string) {
    await run(apiClient.workspace.proposals.$params({ id }).dismiss.post(), "Proposal dismissed.");
  }

  async function exportBackup() {
    const { data, error } = await (apiClient.workspace.export.get() as Promise<ApiResponse>);
    if (error || !data) {
      setToast(error?.message || "Could not build the backup.");
      return;
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `kama-workspace-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast("Backup exported with all briefs and your current work.");
  }

  async function importBackup(file: File) {
    if (file.size > 4_000_000) throw new Error("Use a backup smaller than 4 MB on Vercel.");
    const parsed = JSON.parse(await file.text());
    const payload = parsed.format === "kama-workspace" ? parsed.workspace : parsed.workspace ?? parsed;
    const result = await run(apiClient.workspace.post({ body: { workspace: payload } }), "Backup restored.");
    if (!result) throw new Error("The backup could not be restored.");
  }

  const actions: ReaderActions = {
    onStatus: setStatus,
    onToggleList: (field) => selected && toggleList(selected.id, field),
    onAddTag: addTag,
    onRemoveTag: removeTag,
    onSaveNote: saveNote,
    onAddComment: addComment,
    onUpdateComment: updateComment,
    onDeleteComment: deleteComment,
    onOpenReference: (resource) => setReference({ open: true, resource }),
    onDeleteReference: deleteReference,
    onConfirmProposal: (id) => void confirmProposal(id),
    onDismissProposal: (id) => void dismissProposal(id),
  };

  const done = stats.reviewed + stats.passed;
  const percent = Math.round((done / stats.total) * 100);

  return (
    <div className="workspace-shell">
      <WorkspaceSidebar
        catalog={catalog as Catalog}
        stats={stats}
        view={view}
        enterprise={enterprise}
        agentConfigured={agentConfigured}
        onView={(next) => {
          setView(next);
          setMobileView("list");
        }}
        onEnterprise={(id) => {
          setEnterprise(id);
          setMobileView("list");
        }}
      />

      <main className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> <strong>Challenge review</strong>
          </div>
          <div className="topbar-actions">
            <span className={`live-state ${syncState}`} role="status" title="Workspace live sync">
              <span className="live-dot" />
              {syncState === "live" ? "Live" : syncState === "syncing" ? "Updating…" : "Offline"}
            </span>
            <span className={`save-state ${saveState}`} role="status">
              {saveState === "saving" ? "Saving…" : saveState === "error" ? "Save failed" : "Saved"}
            </span>
            <button className="button small subtle" type="button" onClick={() => void exportBackup()}>
              Export backup
            </button>
            <button className="button small subtle" type="button" onClick={() => setImportOpen(true)}>
              Restore
            </button>
            {pendingProposals.length ? (
              <button
                className="button small"
                type="button"
                onClick={() => select(pendingProposals[0].challengeId)}
              >
                Proposals ({pendingProposals.length})
              </button>
            ) : null}
            <button className="button small" type="button" onClick={() => setChatOpen((value) => !value)}>
              <Icon name="chat" size={15} /> Agent
            </button>
          </div>
        </header>

        <section className="workspace-heading">
          <div>
            <div className="eyebrow">KAMA 2026 · ROUND 1</div>
            <h1>{viewTitles[view]}</h1>
            <p>
              Signed in as {viewerEmail}. Read the briefs, keep notes, and build a shortlist.
            </p>
          </div>
          <div className="progress-block">
            <div>
              <span>
                {done} of {stats.total} reviewed
              </span>
              <strong>{percent}%</strong>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${percent}%` }} />
            </div>
          </div>
        </section>

        <section className="filterbar" aria-label="Challenge filters">
          <label className="search-wrap">
            <Icon name="search" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              placeholder="Search challenges, notes, or tags"
              aria-label="Search challenges, notes, or tags"
              onChange={(event) => {
                setQuery(event.target.value);
                setMobileView("list");
              }}
            />
            <kbd>/</kbd>
          </label>
          <select
            aria-label="Filter by tag"
            value={tagFilter}
            onChange={(event) => {
              setTagFilter(event.target.value);
              setMobileView("list");
            }}
          >
            <option value="">All tags</option>
            {knownTags.map((tag) => (
              <option value={tag} key={tag}>
                {tag}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by review status"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value as Status | "");
              setMobileView("list");
            }}
          >
            <option value="">All statuses</option>
            <option value="unreviewed">Not reviewed</option>
            <option value="reviewing">In review</option>
            <option value="reviewed">Reviewed</option>
            <option value="passed">Passed</option>
          </select>
          {query || tagFilter || statusFilter || enterprise ? (
            <button
              className="text-button"
              type="button"
              onClick={() => {
                setQuery("");
                setTagFilter("");
                setStatusFilter("");
                setEnterprise("");
                setView("all");
              }}
            >
              Clear filters
            </button>
          ) : null}
        </section>

        <div className="review-layout">
          <ChallengeList
            items={items}
            selectedId={selected?.id ?? ""}
            emptyMessage={
              view === "longlist"
                ? "Flag a challenge to add it to your longlist."
                : "Change the filters or add a challenge to this list."
            }
            pendingByChallenge={pendingByChallenge}
            onSelect={select}
            onToggleList={(id, field) => void toggleList(id, field)}
            onShowAll={() => {
              setView("all");
              setQuery("");
              setTagFilter("");
              setStatusFilter("");
              setEnterprise("");
            }}
          />

          {selected && record ? (
            <Reader
              challenge={selected}
              record={record}
              items={items as ChallengeSummary[]}
              index={index}
              tab={tab}
              knownTags={knownTags}
              proposals={selectedProposals}
              mobileVisible={mobileView === "reader"}
              onTab={setTab}
              onSelect={select}
              onBack={() => setMobileView("list")}
              actions={actions}
            />
          ) : (
            <section className="reader mobile-visible">
              <div className="reader-empty">
                <Icon name="bookmark" size={30} />
                <h2>Choose a challenge</h2>
                <p>Select a challenge to read the full brief and add your review.</p>
              </div>
            </section>
          )}
        </div>
      </main>

      {toast ? (
        <div className="toast" role="status">
          {toast}
          <button type="button" onClick={() => setToast(null)}>
            Dismiss
          </button>
        </div>
      ) : null}

      <button className="chat-toggle" type="button" onClick={() => setChatOpen(true)}>
        <Icon name="spark" size={16} /> Ask the agent
        {pendingProposals.length ? <span className="pill warn">{pendingProposals.length} pending</span> : null}
      </button>

      <ChatPanel
        open={chatOpen}
        challengeCode={selected?.code}
        proposals={workspace.proposals}
        onClose={() => setChatOpen(false)}
        onConfirmProposal={confirmProposal}
        onDismissProposal={dismissProposal}
      />

      <ReferenceDialog
        open={reference.open}
        resource={reference.resource}
        onClose={() => setReference({ open: false })}
        onSave={async (values) => {
          const ok = await saveReference(values, reference.resource?.id);
          if (ok) setReference({ open: false });
          return ok;
        }}
      />

      <ImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={async (file) => {
          await importBackup(file);
          setImportOpen(false);
        }}
      />
    </div>
  );
}

function ReferenceDialog({
  open,
  resource,
  onClose,
  onSave,
}: {
  open: boolean;
  resource?: Resource;
  onClose: () => void;
  onSave: (values: { title: string; url: string; detail: string }) => Promise<boolean>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [detail, setDetail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(resource?.title ?? "");
      setUrl(resource?.url ?? "");
      setDetail(resource?.detail ?? "");
      setError("");
      dialog.current?.showModal();
    } else {
      dialog.current?.close();
    }
  }, [open, resource]);

  return (
    <dialog ref={dialog} onCancel={onClose} onClose={onClose}>
      <form
        className="dialog-body"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!title.trim()) return;
          if (url && !/^https?:\/\//i.test(url)) {
            setError("Use a link that starts with http:// or https://.");
            return;
          }
          setBusy(true);
          setError("");
          try {
            await onSave({ title, url, detail });
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not save this reference.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="dialog-heading">
          <h2>{resource ? "Edit information" : "Add information"}</h2>
          <button className="icon-button" type="button" aria-label="Close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <p>Save a reference, an idea, or a research finding with this challenge.</p>
        <label>
          Title
          <input value={title} maxLength={200} required placeholder="For example, a possible pilot partner" onChange={(event) => setTitle(event.target.value)} />
        </label>
        <label>
          Link <span>(optional)</span>
          <input value={url} type="url" placeholder="https://" onChange={(event) => setUrl(event.target.value)} />
        </label>
        <label>
          Details <span>(optional)</span>
        </label>
        {open ? (
          <MarkdownEditor
            key={resource?.id ?? "new"}
            label="Details"
            value={detail}
            placeholder="Add the information you want to keep…"
            limit={20_000}
            onChange={setDetail}
          />
        ) : null}
        {error ? <p className="form-error">{error}</p> : null}
        <div className="dialog-actions">
          <button className="button" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" type="submit" disabled={busy || !title.trim()}>
            {busy ? "Saving…" : "Save information"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function ImportDialog({
  open,
  onClose,
  onImport,
}: {
  open: boolean;
  onClose: () => void;
  onImport: (file: File) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setError("");
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  return (
    <dialog ref={dialog} onCancel={onClose} onClose={onClose}>
      <form
        className="dialog-body"
        onSubmit={async (event) => {
          event.preventDefault();
          const file = (event.currentTarget.elements.namedItem("backup") as HTMLInputElement).files?.[0];
          if (!file) return;
          setBusy(true);
          setError("");
          try {
            await onImport(file);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not restore this backup.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="dialog-heading">
          <h2>Restore a backup</h2>
          <button className="icon-button" type="button" aria-label="Close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <p>This replaces your comments, notes, tags, longlist, and shortlist. Export your current work first.</p>
        <label>
          Backup file
          <input name="backup" type="file" accept="application/json,.json" required />
        </label>
        {error ? <p className="form-error">{error}</p> : null}
        <div className="dialog-actions">
          <button className="button" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" type="submit" disabled={busy}>
            {busy ? "Restoring…" : "Restore backup"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
