import { createEndpoint } from "@farm.js/core/api";
import { requireOwner } from "@/lib/authz";
import { mutateWorkspace } from "@/lib/store";
import { confirmProposal } from "@/lib/workspace";

export const POST = createEndpoint(
  {
    method: "POST",
    middleware: [requireOwner],
  },
  async ({ params }) => {
    const proposalId = String(params.id ?? "");
    let applied: string[] = [];
    const workspace = await mutateWorkspace((draft) => {
      const result = confirmProposal(draft, proposalId);
      applied = result.applied;
    });
    return { workspace, applied };
  },
);
