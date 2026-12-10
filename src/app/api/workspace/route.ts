import { createEndpoint } from "@farm.js/core/api";
import { catalog } from "@/lib/catalog";
import { requireOwner } from "@/lib/authz";
import { mutateWorkspace, readWorkspace } from "@/lib/store";
import { workspaceStats } from "@/lib/workspace";
import { parseImport } from "@/lib/validation";
import { z } from "zod";

export const GET = createEndpoint(
  {
    method: "GET",
    middleware: [requireOwner],
  },
  async () => {
    const workspace = await readWorkspace();
    return {
      workspace,
      stats: workspaceStats(workspace, catalog.challenges.length),
    };
  },
);

export const POST = createEndpoint(
  {
    method: "POST",
    body: z.object({ workspace: z.unknown() }),
    middleware: [requireOwner],
  },
  async ({ body }) => {
    const known = new Set(catalog.challenges.map((challenge) => challenge.id));
    const incoming = parseImport(body.workspace, known);
    const workspace = await mutateWorkspace((draft) => {
      draft.challenges = incoming.challenges;
      draft.proposals = incoming.proposals;
    });
    return { workspace, restored: true };
  },
);


