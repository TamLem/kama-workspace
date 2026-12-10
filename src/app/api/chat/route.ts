import { createAgentUIStreamResponse } from "ai";
import { buildChatAgent } from "@/lib/chat-agent";
import { currentViewer } from "@/lib/authz";

export const maxDuration = 60;

export async function POST(request: Request) {
  const viewer = await currentViewer(request);
  if (!viewer) return Response.json({ error: "Sign in to use the review agent." }, { status: 401 });

  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ error: "Cross-site chat requests are not allowed." }, { status: 403 });
  }

  let body: { messages?: unknown; challengeCode?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send a JSON chat request." }, { status: 400 });
  }

  if (!Array.isArray(body.messages)) {
    return Response.json({ error: "The chat request is missing messages." }, { status: 400 });
  }

  // The browser may only send the conversation. Never accept a client-supplied
  // system message, and keep the history bounded.
  const messages = body.messages
    .filter((message) => message && typeof message === "object" && (message as { role?: unknown }).role !== "system")
    .slice(-60);
  if (!messages.length) {
    return Response.json({ error: "The chat request has no user messages." }, { status: 400 });
  }

  const challengeCode = typeof body.challengeCode === "string" ? body.challengeCode.slice(0, 40) : undefined;
  const agent = buildChatAgent(challengeCode);

  return createAgentUIStreamResponse({
    agent,
    uiMessages: messages,
    abortSignal: request.signal,
    onError: (error) => {
      console.error("[kama] chat failed", error);
      return "The review agent hit an error. Try again, or ask a narrower question.";
    },
  });
}
