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
    body: z
      .object({
        challenge: z.string().min(1).max(100),
        longlisted: z.boolean().optional(),
        shortlisted: z.boolean().optional(),
      })
      .refine((value) => value.longlisted !== undefined || value.shortlisted !== undefined, {
        message: "Set longlisted or shortlisted.",
      }),
    middleware: [requireOwner],
    mcp: {
      name: "set_lists",
      description: "Add or remove a challenge from the longlist or shortlist. Arguments: { body: { challenge, longlisted?, shortlisted? } }.",
      destructiveHint: false,
      idempotentHint: true,
    },
  },
  async ({ body, request }) => {
    const challenge = requireChallenge(body.challenge);
    let applied: string[] = [];
    const workspace = await mutateWorkspace((draft) => {
      applied = applyChanges(draft, challenge.id, {
        longlisted: body.longlisted,
        shortlisted: body.shortlisted,
      });
    });
    return mutationResult(request, workspace, applied);
  },
);
