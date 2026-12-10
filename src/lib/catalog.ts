import catalogJson from "@/content/challenges.json";
import type { Catalog, Challenge, ChallengeRecord, Workspace } from "./types";

export const catalog = catalogJson as unknown as Catalog;

export const challengesById = new Map<string, Challenge>(
  catalog.challenges.map((challenge) => [challenge.id, challenge]),
);

export const challengesByCode = new Map<string, Challenge>(
  catalog.challenges.map((challenge) => [challenge.code.toLowerCase(), challenge]),
);

export function findChallenge(idOrCode: string): Challenge | undefined {
  return challengesById.get(idOrCode) ?? challengesByCode.get(idOrCode.toLowerCase());
}

export function requireChallenge(idOrCode: string): Challenge {
  const challenge = findChallenge(idOrCode);
  if (!challenge) throw new Error(`Unknown challenge: ${idOrCode}`);
  return challenge;
}

export function briefText(challenge: Challenge): string {
  return [challenge.title, challenge.question, challenge.summary, ...challenge.sections.map((s) => `${s.heading}\n${s.text}`)].join("\n\n");
}

export function emptyRecord(): ChallengeRecord {
  return {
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

export function recordFor(workspace: Workspace, challengeId: string): ChallengeRecord {
  return workspace.challenges[challengeId] ?? emptyRecord();
}

export type SearchHit = {
  id: string;
  code: string;
  title: string;
  enterprise: string;
  sector: string;
  snippet: string;
};

const normalize = (value: string) => value.toLowerCase().normalize("NFKD");

export function searchWorkspace(workspace: Workspace, query: string, limit = 20): SearchHit[] {
  const needle = normalize(query.trim());
  if (!needle) {
    return catalog.challenges.slice(0, limit).map(toHit);
  }

  const scored: Array<{ score: number; hit: SearchHit }> = [];
  for (const challenge of catalog.challenges) {
    const record = recordFor(workspace, challenge.id);
    const fields: Array<[string, number]> = [
      [challenge.title, 8],
      [challenge.code, 6],
      [challenge.enterprise, 4],
      [challenge.sector, 3],
      [challenge.question, 5],
      [challenge.summary, 3],
      ...challenge.sections.map((section) => [`${section.heading} ${section.text}`, 1] as [string, number]),
      [record.notes, 2],
      [record.tags.join(" "), 3],
      ...record.comments.map((comment) => [comment.text, 2] as [string, number]),
      ...record.resources.map((resource) => [`${resource.title} ${resource.detail} ${resource.url}`, 2] as [string, number]),
    ];

    let score = 0;
    let snippet = "";
    for (const [text, weight] of fields) {
      const index = normalize(text).indexOf(needle);
      if (index >= 0) {
        score += weight;
        if (!snippet || weight > 4) snippet = excerpt(text, index, query.trim().length);
      }
    }
    if (score > 0) {
      scored.push({ score, hit: { ...toHit(challenge), snippet: snippet || challenge.summary } });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.hit);
}

function toHit(challenge: Challenge): SearchHit {
  return {
    id: challenge.id,
    code: challenge.code,
    title: challenge.title,
    enterprise: challenge.enterprise,
    sector: challenge.sector,
    snippet: challenge.summary,
  };
}

function excerpt(text: string, index: number, length: number): string {
  const start = Math.max(0, index - 80);
  const end = Math.min(text.length, index + length + 120);
  return `${start > 0 ? "…" : ""}${text.slice(start, end).replace(/\s+/g, " ").trim()}${end < text.length ? "…" : ""}`;
}
