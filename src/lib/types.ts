export const STATUSES = ["unreviewed", "reviewing", "reviewed", "passed"] as const;
export type Status = (typeof STATUSES)[number];

export type ChallengeSection = {
  heading: string;
  text: string;
};

export type Challenge = {
  id: string;
  code: string;
  enterpriseId: string;
  enterprise: string;
  sector: string;
  title: string;
  question: string;
  summary: string;
  sections: ChallengeSection[];
  sourceUrl: string;
};

export type Enterprise = {
  id: string;
  name: string;
  code: string;
  sector: string;
  count: number;
};

export type Catalog = {
  cohort: string;
  sourceUrl: string;
  retrievedOn: string;
  deadline: string;
  enterprises: Enterprise[];
  challenges: Challenge[];
};

export type Comment = {
  id: string;
  text: string;
  createdAt: string;
};

export type Resource = {
  id: string;
  title: string;
  url: string;
  detail: string;
};

export type ChallengeRecord = {
  status: Status;
  shortlisted: boolean;
  longlisted: boolean;
  tags: string[];
  notes: string;
  commentDraft: string;
  comments: Comment[];
  resources: Resource[];
};

export type ChangeSet = {
  status?: Status;
  longlisted?: boolean;
  shortlisted?: boolean;
  addTags?: string[];
  removeTags?: string[];
  notes?: string;
  addComments?: string[];
  addResources?: Array<{ title: string; url?: string; detail?: string }>;
};

export type Proposal = {
  id: string;
  challengeId: string;
  summary: string;
  changes: ChangeSet;
  createdAt: string;
  createdBy: "chat" | "agent" | "person";
  status: "pending" | "applied" | "dismissed";
};

export type Workspace = {
  version: 1;
  revision: number;
  updatedAt: string | null;
  challenges: Record<string, ChallengeRecord>;
  proposals: Proposal[];
};

export const statusLabels: Record<Status, string> = {
  unreviewed: "Not reviewed",
  reviewing: "In review",
  reviewed: "Reviewed",
  passed: "Passed",
};
