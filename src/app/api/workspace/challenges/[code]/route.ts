import { createEndpoint } from "@farm.js/core/api";
import { challengeDetail } from "@/lib/queries";
import { requireOwner } from "@/lib/authz";
import { readWorkspace } from "@/lib/store";

export const GET = createEndpoint(
  {
    method: "GET",
    middleware: [requireOwner],
    mcp: {
      name: "get_challenge",
      description: "Read one challenge brief in full, plus its status, tags, notes, comments, references and pending proposals. Arguments: { params: { code } }.",
      readOnlyHint: true,
    },
  },
  async ({ params }) => {
    const code = String(params.code ?? "");
    const workspace = await readWorkspace();
    const detail = challengeDetail(workspace, code);
    if (!detail) return Response.json({ error: "Challenge not found." }, { status: 404 });
    return detail;
  },
);
