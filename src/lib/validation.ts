import { z } from "zod";
import { STATUSES, type ChangeSet, type ChallengeRecord, type Workspace } from "./types";

const nonEmpty = (max: number) => z.string().trim().min(1).max(max);

export const StatusSchema = z.enum(STATUSES);

export const CommentSchema = z.object({
  id: nonEmpty(100),
  text: nonEmpty(20_000),
  createdAt: nonEmpty(60),
});

export const ResourceSchema = z.object({
  id: nonEmpty(100),
  title: nonEmpty(200),
  url: z
    .string()
    .max(4_000)
    .refine(
      (value) => value === "" || /^https?:\/\//i.test(value),
      "Reference links must start with http:// or https://.",
    ),
  detail: z.string().max(20_000),
});

export const TagSchema = z.string().trim().min(1).max(40);

export const RecordSchema = z.object({
  status: StatusSchema,
  shortlisted: z.boolean(),
  longlisted: z.boolean(),
  tags: z.array(TagSchema).max(30),
  notes: z.string().max(100_000),
  commentDraft: z.string().max(100_000).default(""),
  comments: z.array(CommentSchema).max(500),
  resources: z.array(ResourceSchema).max(500),
});

export const ChangeSetSchema = z.object({
  status: StatusSchema.optional(),
  longlisted: z.boolean().optional(),
  shortlisted: z.boolean().optional(),
  addTags: z.array(TagSchema).max(30).optional(),
  removeTags: z.array(TagSchema).max(30).optional(),
  notes: z.string().max(100_000).optional(),
  addComments: z.array(nonEmpty(20_000)).max(20).optional(),
  addResources: z
    .array(
      z.object({
        title: nonEmpty(200),
        url: z
          .string()
          .max(4_000)
          .optional()
          .default("")
          .refine(
            (value) => value === "" || /^https?:\/\//i.test(value),
            "Reference links must start with http:// or https://.",
          ),
        detail: z.string().max(20_000).optional().default(""),
      }),
    )
    .max(20)
    .optional(),
});

export const ProposalSchema = z.object({
  id: nonEmpty(100),
  challengeId: z.string().max(100),
  summary: nonEmpty(500),
  changes: ChangeSetSchema,
  createdAt: nonEmpty(60),
  createdBy: z.enum(["chat", "agent", "person"]).default("chat"),
  status: z.enum(["pending", "applied", "dismissed"]).default("pending"),
});

export const WorkspaceSchema = z.object({
  version: z.literal(1),
  revision: z.number().int().nonnegative(),
  updatedAt: z.string().nullable(),
  challenges: z.record(z.string(), RecordSchema),
  proposals: z.array(ProposalSchema).default([]),
});

export function emptyWorkspace(): Workspace {
  return {
    version: 1,
    revision: 0,
    updatedAt: null,
    challenges: {},
    proposals: [],
  };
}

export function parseWorkspace(value: unknown, knownIds: Set<string>): Workspace {
  const parsed = WorkspaceSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`Invalid workspace: ${parsed.error.issues[0]?.message ?? "unknown error"}`);
  }
  const workspace = parsed.data as Workspace;
  const keys = Object.keys(workspace.challenges);
  if (keys.length > knownIds.size) throw new Error("The workspace has too many challenges.");
  for (const key of keys) {
    if (!knownIds.has(key)) throw new Error("The workspace contains an unknown challenge.");
  }
  for (const proposal of workspace.proposals) {
    if (!knownIds.has(proposal.challengeId)) {
      throw new Error("A pending proposal refers to an unknown challenge.");
    }
  }
  workspace.challenges = Object.fromEntries(
    Object.entries(workspace.challenges).map(([id, record]) => [id, cleanRecord(record)]),
  ) as Workspace["challenges"];
  return workspace;
}

function cleanRecord(record: ChallengeRecord): ChallengeRecord {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const tag of record.tags) {
    const key = tag.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      tags.push(tag);
    }
  }
  return { ...record, tags };
}

export function parseImport(value: unknown, knownIds: Set<string>): Workspace {
  if (!value || typeof value !== "object") throw new Error("Select a KAMA workspace backup.");
  const payload = value as { format?: string; workspace?: unknown };
  const workspace = payload.format === "kama-workspace" ? payload.workspace : value;
  return parseWorkspace(workspace, knownIds);
}

export function parseChangeSet(value: unknown): ChangeSet {
  const parsed = ChangeSetSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid change set.");
  }
  return parsed.data as ChangeSet;
}
