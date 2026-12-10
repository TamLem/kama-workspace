import { createEndpoint } from "@farm.js/core/api";
import { z } from "zod";
import { requireChallenge } from "@/lib/catalog";
import { requireOwner } from "@/lib/authz";
import { mutateWorkspace } from "@/lib/store";
import { applyChanges } from "@/lib/workspace";
import { mutationResult } from "@/lib/api-helpers";
import { StatusSchema } from "@/lib/validation";

export const POST = createEndpoint(
  {
    method: "POST",
    body: z.object({ challenge: z.string().min(1).max(100), status: StatusSchema }),
    middleware: [requireOwner],
    mcp: {
      name: "set_review_status",
      description: "Set a challenge's review status to unreviewed, reviewing, reviewed or passed. Arguments: { body: { challenge, status } }.",
      destructiveHint: false,
      idempotentHint: true,
    },
  },
  async ({ body, request }) => {
    const challenge = requireChallenge(body.challenge);
    let applied: string[] = [];
    const workspace = await mutateWorkspace((draft) => {
      applied = applyChanges(draft, challenge.id, { status: body.status });
    });
    return mutationResult(request, workspace, applied);
  },
);
