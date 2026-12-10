import { createEndpoint } from "@farm.js/core/api";
import { requireOwner } from "@/lib/authz";
import { mutateWorkspace } from "@/lib/store";
import { dismissProposal } from "@/lib/workspace";

export const POST = createEndpoint(
  {
    method: "POST",
    middleware: [requireOwner],
  },
  async ({ params }) => {
    const proposalId = String(params.id ?? "");
    let proposal;
    const workspace = await mutateWorkspace((draft) => {
      proposal = dismissProposal(draft, proposalId);
    });
    return { workspace, proposal };
  },
);
