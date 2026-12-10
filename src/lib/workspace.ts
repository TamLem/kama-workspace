import { recordFor, requireChallenge } from "./catalog";
import type { ChangeSet, Proposal, Workspace } from "./types";
import { statusLabels } from "./types";

export function ensureRecord(workspace: Workspace, challengeId: string) {
  if (!workspace.challenges[challengeId]) {
    workspace.challenges[challengeId] = {
      status: "unreviewed",
      shortlisted: false,
      longlisted: false,
      tags: [],
      notes: "",
      commentDraft: "",
      comments: [],
      resources: [],
    };
  }
  return workspace.challenges[challengeId];
}

export function applyChanges(workspace: Workspace, challengeId: string, changes: ChangeSet, now = new Date()): string[] {
  const challenge = requireChallenge(challengeId);
  const record = ensureRecord(workspace, challenge.id);
  const applied: string[] = [];

  if (changes.status) {
    record.status = changes.status;
    applied.push(`Status → ${statusLabels[changes.status]}`);
  }
  if (typeof changes.longlisted === "boolean") {
    record.longlisted = changes.longlisted;
    applied.push(changes.longlisted ? "Added to longlist" : "Removed from longlist");
  }
  if (typeof changes.shortlisted === "boolean") {
    record.shortlisted = changes.shortlisted;
    applied.push(changes.shortlisted ? "Added to shortlist" : "Removed from shortlist");
  }
  if (changes.addTags?.length) {
    const existing = new Set(record.tags.map((tag) => tag.toLowerCase()));
    const added: string[] = [];
    for (const tag of changes.addTags) {
      const clean = tag.trim().replace(/\s+/g, " ");
      if (!clean || existing.has(clean.toLowerCase()) || record.tags.length >= 30) continue;
      existing.add(clean.toLowerCase());
      record.tags.push(clean);
      added.push(clean);
    }
    if (added.length) applied.push(`Tagged ${added.join(", ")}`);
  }
  if (changes.removeTags?.length) {
    const remove = new Set(changes.removeTags.map((tag) => tag.trim().toLowerCase()));
    const before = record.tags.length;
    record.tags = record.tags.filter((tag) => !remove.has(tag.toLowerCase()));
    if (record.tags.length !== before) applied.push(`Removed tags ${changes.removeTags.join(", ")}`);
  }
  if (typeof changes.notes === "string") {
    record.notes = changes.notes;
    applied.push("Updated working notes");
  }
  if (changes.addComments?.length) {
    for (const text of changes.addComments) {
      record.comments.push({
        id: crypto.randomUUID(),
        text: text.trim(),
        createdAt: now.toISOString(),
      });
    }
    applied.push(changes.addComments.length === 1 ? "Added a comment" : `Added ${changes.addComments.length} comments`);
  }
  if (changes.addResources?.length) {
    for (const resource of changes.addResources) {
      record.resources.push({
        id: crypto.randomUUID(),
        title: resource.title.trim(),
        url: (resource.url ?? "").trim(),
        detail: (resource.detail ?? "").trim(),
      });
    }
    applied.push(changes.addResources.length === 1 ? "Added information" : `Added ${changes.addResources.length} references`);
  }

  return applied;
}

export function describeChanges(challengeId: string, changes: ChangeSet): string[] {
  const challenge = requireChallenge(challengeId);
  const lines: string[] = [];
  if (changes.status) lines.push(`Set ${challenge.code} to ${statusLabels[changes.status]}`);
  if (changes.longlisted !== undefined) lines.push(`${changes.longlisted ? "Add" : "Remove"} ${challenge.code} ${changes.longlisted ? "to" : "from"} longlist`);
  if (changes.shortlisted !== undefined) lines.push(`${changes.shortlisted ? "Add" : "Remove"} ${challenge.code} ${changes.shortlisted ? "to" : "from"} shortlist`);
  if (changes.addTags?.length) lines.push(`Add tags: ${changes.addTags.join(", ")}`);
  if (changes.removeTags?.length) lines.push(`Remove tags: ${changes.removeTags.join(", ")}`);
  if (changes.notes !== undefined) lines.push("Replace working notes");
  for (const comment of changes.addComments ?? []) lines.push(`Add comment: ${comment.length > 90 ? `${comment.slice(0, 90)}…` : comment}`);
  for (const resource of changes.addResources ?? []) lines.push(`Add information: ${resource.title}`);
  return lines;
}

export function addProposal(
  workspace: Workspace,
  input: { challengeId: string; summary?: string; changes: ChangeSet; createdBy?: Proposal["createdBy"] },
): Proposal {
  const challenge = requireChallenge(input.challengeId);
  const summary = input.summary?.trim() || describeChanges(challenge.id, input.changes).join("; ");
  const proposal: Proposal = {
    id: crypto.randomUUID(),
    challengeId: challenge.id,
    summary: summary.slice(0, 500),
    changes: input.changes,
    createdAt: new Date().toISOString(),
    createdBy: input.createdBy ?? "chat",
    status: "pending",
  };
  workspace.proposals = [...workspace.proposals.filter((item) => item.status !== "dismissed"), proposal].slice(-50);
  return proposal;
}

export function confirmProposal(workspace: Workspace, proposalId: string): { proposal: Proposal; applied: string[] } {
  const proposal = workspace.proposals.find((item) => item.id === proposalId);
  if (!proposal) throw new Error("That proposed change no longer exists.");
  if (proposal.status !== "pending") throw new Error("That proposed change was already settled.");
  const applied = applyChanges(workspace, proposal.challengeId, proposal.changes);
  proposal.status = "applied";
  return { proposal, applied };
}

export function dismissProposal(workspace: Workspace, proposalId: string): Proposal {
  const proposal = workspace.proposals.find((item) => item.id === proposalId);
  if (!proposal) throw new Error("That proposed change no longer exists.");
  proposal.status = "dismissed";
  return proposal;
}

export type WorkspaceStats = {
  total: number;
  unreviewed: number;
  reviewing: number;
  reviewed: number;
  passed: number;
  longlisted: number;
  shortlisted: number;
  tagged: number;
  withNotes: number;
  comments: number;
  pendingProposals: number;
};

export function workspaceStats(workspace: Workspace, total: number): WorkspaceStats {
  const stats: WorkspaceStats = {
    total,
    unreviewed: 0,
    reviewing: 0,
    reviewed: 0,
    passed: 0,
    longlisted: 0,
    shortlisted: 0,
    tagged: 0,
    withNotes: 0,
    comments: 0,
    pendingProposals: workspace.proposals.filter((item) => item.status === "pending").length,
  };
  for (const id of Object.keys(workspace.challenges)) {
    const record = recordFor(workspace, id);
    stats[record.status] += 1;
    if (record.longlisted) stats.longlisted += 1;
    if (record.shortlisted) stats.shortlisted += 1;
    if (record.tags.length) stats.tagged += 1;
    if (record.notes.trim()) stats.withNotes += 1;
    stats.comments += record.comments.length;
  }
  return stats;
}

export function exportBackup(workspace: Workspace) {
  return {
    format: "kama-workspace",
    exportedAt: new Date().toISOString(),
    workspace,
  };
}
