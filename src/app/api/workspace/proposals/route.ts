import { createEndpoint } from "@farm.js/core/api";
import { requireOwner } from "@/lib/authz";
import { mutateWorkspace, readWorkspace } from "@/lib/store";
import { addProposal } from "@/lib/workspace";
import { ChangeSetSchema } from "@/lib/validation";
import { requireChallenge } from "@/lib/catalog";
import { z } from "zod";

export const GET = createEndpoint(
  {
    method: "GET",
    middleware: [requireOwner],
    query: z.object({
      status: z.enum(["pending", "applied", "dismissed", "all"]).optional(),
    }),
    mcp: {
      name: "list_proposals",
      description: "List proposed workspace changes that are waiting for a person to confirm them.",
      readOnlyHint: true,
    },
  },
  async ({ query }) => {
    const workspace = await readWorkspace();
    const status = query.status ?? "pending";
    const proposals = status === "all" ? workspace.proposals : workspace.proposals.filter((item) => item.status === status);
    return { total: proposals.length, proposals: proposals.slice().reverse() };
  },
);

export const POST = createEndpoint(
  {
    method: "POST",
    body: z.object({
      challenge: z.string().min(1).max(100),
      summary: z.string().max(500).optional(),
      changes: ChangeSetSchema,
    }),
    middleware: [requireOwner],
    mcp: {
      name: "propose_changes",
      description:
        "Propose a change to a challenge and put it in the owner's confirmation queue. Does not modify the record until a person confirms it in the workspace. Arguments: { body: { challenge, summary?, changes } }.",
      destructiveHint: false,
      idempotentHint: false,
    },
  },
  async ({ body }) => {
    const challenge = requireChallenge(body.challenge);
    let proposal;
    await mutateWorkspace((draft) => {
      proposal = addProposal(draft, {
        challengeId: challenge.id,
        summary: body.summary,
        changes: body.changes,
        createdBy: "agent",
      });
    });
    return { proposal };
  },
);
