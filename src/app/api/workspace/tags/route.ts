import { createEndpoint } from "@farm.js/core/api";
import { z } from "zod";
import { requireChallenge } from "@/lib/catalog";
import { requireOwner } from "@/lib/authz";
import { mutationResult } from "@/lib/api-helpers";
import { mutateWorkspace } from "@/lib/store";
import { applyChanges } from "@/lib/workspace";
import { TagSchema } from "@/lib/validation";

export const POST = createEndpoint(
  {
    method: "POST",
    body: z
      .object({
        challenge: z.string().min(1).max(100),
        add: z.array(TagSchema).max(30).optional(),
        remove: z.array(TagSchema).max(30).optional(),
      })
      .refine((value) => value.add?.length || value.remove?.length, { message: "Add or remove a tag." }),
    middleware: [requireOwner],
    mcp: {
      name: "edit_tags",
      description: "Add or remove tags on a challenge. Tag names are shared across challenges. Arguments: { body: { challenge, add?, remove? } }.",
      destructiveHint: false,
      idempotentHint: true,
    },
  },
  async ({ body, request }) => {
    const challenge = requireChallenge(body.challenge);
    let applied: string[] = [];
    const workspace = await mutateWorkspace((draft) => {
      applied = applyChanges(draft, challenge.id, { addTags: body.add, removeTags: body.remove });
    });
    return mutationResult(request, workspace, applied);
  },
);
