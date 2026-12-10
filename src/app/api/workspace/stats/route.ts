import { createEndpoint } from "@farm.js/core/api";
import { catalog } from "@/lib/catalog";
import { requireOwner } from "@/lib/authz";
import { readWorkspace } from "@/lib/store";
import { workspaceStats } from "@/lib/workspace";

export const GET = createEndpoint(
  {
    method: "GET",
    middleware: [requireOwner],
    mcp: {
      name: "workspace_stats",
      description: "Summarise the review workspace: reviewed and passed counts, longlist, shortlist, tags, notes and pending proposals.",
      readOnlyHint: true,
    },
  },
  async () => {
    const workspace = await readWorkspace();
    return workspaceStats(workspace, catalog.challenges.length);
  },
);
