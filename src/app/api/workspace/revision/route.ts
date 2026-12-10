import { createEndpoint } from "@farm.js/core/api";
import { requireOwner } from "@/lib/authz";
import { readWorkspaceRevision } from "@/lib/store";

export const GET = createEndpoint(
  {
    method: "GET",
    middleware: [requireOwner],
  },
  async () => ({ revision: await readWorkspaceRevision() }),
);
