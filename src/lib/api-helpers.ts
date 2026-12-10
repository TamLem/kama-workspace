import type { Workspace } from "./types";

/**
 * Browser calls ask for the new workspace so the UI can replace its state in one
 * hop. MCP tool calls get a compact result instead, so a write does not dump the
 * whole workspace into the model's context.
 */
export function mutationResult(request: Request, workspace: Workspace, applied: string[] | string) {
  if (request.headers.get("x-kama-client") === "ui") {
    return { workspace, applied };
  }
  return { applied, revision: workspace.revision };
}
