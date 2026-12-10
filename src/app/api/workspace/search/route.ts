import { createEndpoint } from "@farm.js/core/api";
import { searchWorkspace as search } from "@/lib/catalog";
import { requireOwner } from "@/lib/authz";
import { readWorkspace } from "@/lib/store";
import { z } from "zod";

export const GET = createEndpoint(
  {
    method: "GET",
    middleware: [requireOwner],
    query: z.object({ q: z.string().trim().min(1).max(300) }),
    mcp: {
      name: "search_workspace",
      description: "Search challenge briefs, notes, comments, references and tags, and return matching challenges with an excerpt. Arguments: { query: { q } }.",
      readOnlyHint: true,
    },
  },
  async ({ query }) => {
    const workspace = await readWorkspace();
    const results = search(workspace, query.q, 20);
    return { query: query.q, total: results.length, results };
  },
);
