import { createEndpoint } from "@farm.js/core/api";
import { catalog } from "@/lib/catalog";
import type { Status } from "@/lib/types";
import { listChallenges, type ChallengeView } from "@/lib/queries";
import { requireOwner } from "@/lib/authz";
import { readWorkspace } from "@/lib/store";
import { z } from "zod";

const ViewSchema = z.enum(["all", "longlist", "shortlist", "reviewed", "passed"]);
const StatusSchema = z.enum(["unreviewed", "reviewing", "reviewed", "passed"]);

export const GET = createEndpoint(
  {
    method: "GET",
    middleware: [requireOwner],
    query: z.object({
      view: ViewSchema.optional(),
      enterprise: z.string().max(100).optional(),
      status: StatusSchema.optional(),
      tag: z.string().max(40).optional(),
      query: z.string().max(300).optional(),
      limit: z.coerce.number().int().min(1).max(100).optional(),
    }),
    mcp: {
      name: "list_challenges",
      description: "List KAMA challenge briefs with their review status, tags, longlist and shortlist flags. Arguments: { query: { view?, enterprise?, status?, tag?, query?, limit? } }.",
      readOnlyHint: true,
    },
  },
  async ({ query }) => {
    const workspace = await readWorkspace();
    const challenges = listChallenges(workspace, {
      view: query.view as ChallengeView | undefined,
      enterprise: query.enterprise,
      status: query.status as Status | undefined,
      tag: query.tag,
      query: query.query,
      limit: query.limit,
    });
    return { total: challenges.length, challenges, deadline: catalog.deadline };
  },
);
