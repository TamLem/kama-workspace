import { briefText, catalog, findChallenge, recordFor, searchWorkspace } from "./catalog";
import { workspaceStats } from "./workspace";
import type { Challenge, ChallengeRecord, Status, Workspace } from "./types";

export type ChallengeView = "all" | "longlist" | "shortlist" | "reviewed" | "passed";

export type ListParams = {
  view?: ChallengeView;
  enterprise?: string;
  status?: Status;
  tag?: string;
  query?: string;
  limit?: number;
};

export type ChallengeSummary = {
  id: string;
  code: string;
  title: string;
  enterprise: string;
  sector: string;
  question: string;
  summary: string;
  status: Status;
  longlisted: boolean;
  shortlisted: boolean;
  tags: string[];
  comments: number;
  hasNotes: boolean;
  resources: number;
};

export function summarize(challenge: Challenge, record: ChallengeRecord): ChallengeSummary {
  return {
    id: challenge.id,
    code: challenge.code,
    title: challenge.title,
    enterprise: challenge.enterprise,
    sector: challenge.sector,
    question: challenge.question,
    summary: challenge.summary,
    status: record.status,
    longlisted: record.longlisted,
    shortlisted: record.shortlisted,
    tags: record.tags,
    comments: record.comments.length,
    hasNotes: Boolean(record.notes.trim()),
    resources: record.resources.length,
  };
}

export function listChallenges(workspace: Workspace, params: ListParams = {}): ChallengeSummary[] {
  const view = params.view ?? "all";
  const tag = params.tag?.trim().toLowerCase();
  const needle = params.query?.trim().toLowerCase();

  const items = catalog.challenges
    .filter((challenge) => {
      const record = recordFor(workspace, challenge.id);
      if (view === "longlist" && !record.longlisted) return false;
      if (view === "shortlist" && !record.shortlisted) return false;
      if (view === "reviewed" && record.status !== "reviewed") return false;
      if (view === "passed" && record.status !== "passed") return false;
      if (params.enterprise && challenge.enterpriseId !== params.enterprise) return false;
      if (params.status && record.status !== params.status) return false;
      if (tag && !record.tags.some((item) => item.toLowerCase() === tag)) return false;
      if (needle) {
        const haystack = [
          challenge.code,
          challenge.title,
          challenge.question,
          challenge.summary,
          challenge.enterprise,
          challenge.sector,
          briefText(challenge),
          record.notes,
          record.tags.join(" "),
          ...record.comments.map((comment) => comment.text),
          ...record.resources.map((resource) => `${resource.title} ${resource.detail} ${resource.url}`),
        ]
          .join("\n")
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    })
    .map((challenge) => summarize(challenge, recordFor(workspace, challenge.id)));

  return items.slice(0, Math.min(params.limit ?? 100, 100));
}

export function challengeDetail(workspace: Workspace, idOrCode: string) {
  const challenge = findChallenge(idOrCode);
  if (!challenge) return null;
  const record = recordFor(workspace, challenge.id);
  return {
    challenge,
    record,
    proposals: workspace.proposals.filter(
      (proposal) => proposal.challengeId === challenge.id && proposal.status === "pending",
    ),
  };
}

export function catalogOverview(workspace: Workspace) {
  return {
    cohort: catalog.cohort,
    deadline: catalog.deadline,
    retrievedOn: catalog.retrievedOn,
    sourceUrl: catalog.sourceUrl,
    enterprises: catalog.enterprises,
    stats: workspaceStats(workspace, catalog.challenges.length),
    views: {
      longlist: listChallenges(workspace, { view: "longlist" }),
      shortlist: listChallenges(workspace, { view: "shortlist" }),
      reviewed: listChallenges(workspace, { view: "reviewed" }),
      passed: listChallenges(workspace, { view: "passed" }),
    },
    search: (query: string) => searchWorkspace(workspace, query),
  };
}
