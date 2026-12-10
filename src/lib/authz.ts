import type { EndpointMiddlewareContext } from "@farm.js/core/api";
import type { FarmMCPAuthorizeContext, FarmMCPAuthorization } from "@farm.js/core";

export type Viewer = {
  id: string;
  email: string;
  name: string;
};

export function ownerEmails(): string[] {
  return (process.env.KAMA_OWNER_EMAIL ?? "")
    .split(/[,;]/)
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isOwner(email: string | undefined | null): boolean {
  if (!email) return false;
  const allowed = ownerEmails();
  if (!allowed.length) return process.env.NODE_ENV !== "production";
  return allowed.includes(email.toLowerCase());
}

export async function currentViewer(request?: Request): Promise<Viewer | null> {
  const { auth } = await import("@farm.js/auth/server");
  const user = await auth.user(request ? { request } : undefined);
  if (!user || !isOwner(user.email)) return null;
  return { id: user.id, email: user.email, name: user.name || user.email };
}

export function unauthorized(message = "Sign in to use this workspace."): Response {
  return Response.json({ error: message }, { status: 401 });
}

export function forbidden(message = "This account is not the workspace owner."): Response {
  return Response.json({ error: message }, { status: 403 });
}

/** Endpoint middleware: a signed-in owner, or a 401/403 response. */
export async function requireOwner({ request }: EndpointMiddlewareContext) {
  if (validAgentToken(bearerToken(request))) {
    return { viewer: { id: "agent:token", email: "agent@local", name: "Workspace agent" } };
  }
  const viewer = await currentViewer(request);
  if (!viewer) {
    const { auth } = await import("@farm.js/auth/server");
    const user = await auth.user({ request });
    return user ? forbidden() : unauthorized();
  }
  return { viewer };
}

export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header?.toLowerCase().startsWith("bearer ")) return null;
  return header.slice(7).trim();
}

export function validAgentToken(token: string | null): boolean {
  const expected = process.env.KAMA_AGENT_TOKEN ?? "";
  if (!expected || expected.length < 24 || !token || token.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= expected.charCodeAt(index) ^ token.charCodeAt(index);
  }
  return difference === 0;
}

const READ_TOOLS = [
  "list_challenges",
  "get_challenge",
  "search_workspace",
  "workspace_stats",
  "list_proposals",
] as const;

const WRITE_TOOLS = [
  "set_review_status",
  "set_lists",
  "edit_tags",
  "save_note",
  "edit_comments",
  "edit_references",
  "propose_changes",
] as const;

const ALL_TOOLS = [...READ_TOOLS, ...WRITE_TOOLS] as const;

/**
 * One policy for the MCP transport: owner sessions get every exposed tool, and
 * a bearer agent token gets the same catalog (writes are annotated destructive
 * so the client can ask before running one).
 */
export async function authorizeAgent({ request, tools }: FarmMCPAuthorizeContext): Promise<FarmMCPAuthorization | false> {
  if (validAgentToken(bearerToken(request))) {
    const names = new Set(tools.map((tool) => tool.name));
    const allowed = ALL_TOOLS.filter((name) => names.has(name));
    return { subject: "agent:token", scopes: ["workspace:read", "workspace:write"], tools: allowed };
  }

  const viewer = await currentViewer(request);
  if (!viewer) return false;
  return {
    subject: `person:${viewer.id}`,
    scopes: ["workspace:read", "workspace:write"],
    tools: tools.map((tool) => tool.name),
  };
}
