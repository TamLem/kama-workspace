import { createEndpoint } from "@farm.js/core/api";
import { catalog } from "@/lib/catalog";
import { requireOwner } from "@/lib/authz";
import { readWorkspace } from "@/lib/store";
import { exportBackup } from "@/lib/workspace";

export const GET = createEndpoint(
  {
    method: "GET",
    middleware: [requireOwner],
  },
  async () => {
    const workspace = await readWorkspace();
    return { ...exportBackup(workspace), catalog };
  },
);
