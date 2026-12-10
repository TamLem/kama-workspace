import { createEndpoint } from "@farm.js/core/api";
import { z } from "zod";
import { requireChallenge } from "@/lib/catalog";
import { requireOwner } from "@/lib/authz";
import { mutationResult } from "@/lib/api-helpers";
import { mutateWorkspace } from "@/lib/store";
import { applyChanges } from "@/lib/workspace";

export const POST = createEndpoint(
  {
    method: "POST",
    body: z.object({
      challenge: z.string().min(1).max(100),
      notes: z.string().max(100_000),
    }),
    middleware: [requireOwner],
    mcp: {
      name: "save_note",
      description: "Replace a challenge's working notes with new markdown text. Arguments: { body: { challenge, notes } }.",
      destructiveHint: true,
      idempotentHint: true,
    },
  },
  async ({ body, request }) => {
    const challenge = requireChallenge(body.challenge);
    let applied: string[] = [];
    const workspace = await mutateWorkspace((draft) => {
      applied = applyChanges(draft, challenge.id, { notes: body.notes });
    });
    return mutationResult(request, workspace, applied);
  },
);
