import { ToolLoopAgent, stepCountIs, tool } from "ai";
import { z } from "zod";
import { catalog, findChallenge, searchWorkspace } from "./catalog";
import { challengeDetail, listChallenges, type ChallengeView } from "./queries";
import { mutateWorkspace, readWorkspace } from "./store";
import { addProposal, workspaceStats } from "./workspace";
import { ChangeSetSchema } from "./validation";
import { STATUSES } from "./types";

const StatusSchema = z.enum(STATUSES);
const ViewSchema = z.enum(["all", "longlist", "shortlist", "reviewed", "passed"]);

const INSTRUCTIONS = `You are the review partner inside a private KAMA 2026 challenge workspace.

The workspace contains 21 published challenge briefs from eight Ethiopian enterprises, plus the owner's review state: status, longlist, shortlist, tags, notes, comments and references.

What you can do:
- Read every brief, the owner's notes, comments, tags and lists.
- Propose changes with the propose_changes tool. A proposal is NOT applied immediately; the owner confirms it in the workspace. Never claim a change is done.
- You cannot apply proposals yourself. If the owner asks for a change, call propose_changes once and tell them to confirm it.

How to answer:
- Cite challenge codes (for example EAG-01) and enterprise names.
- Prefer list_challenges, search_workspace and get_challenge over reciting every brief.
- When comparing, be concrete about the pilot, data, constraints and the twelve-week measures.
- Keep answers short unless the owner asks for a full comparison.
- If the owner asks what to build, give a recommendation with trade-offs, not a list of all 21.
- Never invent facts outside the briefs. Say when the brief does not cover something.

The owner works alone, applying by 7 January 2027. Read + write with confirmation is the policy.`;

export function buildChatAgent(challengeCode?: string) {
  const model = process.env.AI_MODEL ?? "anthropic/claude-sonnet-5.5";
  const context = challengeCode && findChallenge(challengeCode)
    ? `\n\nThe owner currently has ${challengeCode.toUpperCase()} open. Treat it as the default subject unless they name another challenge.`
    : "";

  return new ToolLoopAgent({
    model,
    instructions: INSTRUCTIONS + context,
    stopWhen: stepCountIs(10),
    tools: {
      list_challenges: tool({
        description:
          "List challenge summaries with review status, tags and list flags. Filter by view, enterprise, status, tag or a text query.",
        inputSchema: z.object({
          view: ViewSchema.optional().describe("all, longlist, shortlist, reviewed or passed"),
          enterprise: z.string().optional().describe("Enterprise id or code, such as ethiopian-airlines-group or EAG"),
          status: StatusSchema.optional(),
          tag: z.string().optional(),
          query: z.string().optional(),
          limit: z.number().int().min(1).max(21).optional(),
        }),
        execute: async (input) => {
          const workspace = await readWorkspace();
          const enterprise = input.enterprise
            ? catalog.enterprises.find(
                (item) =>
                  item.id === input.enterprise ||
                  item.code.toLowerCase() === input.enterprise!.toLowerCase() ||
                  item.name.toLowerCase() === input.enterprise!.toLowerCase(),
              )?.id
            : undefined;
          const challenges = listChallenges(workspace, {
            view: input.view as ChallengeView | undefined,
            enterprise,
            status: input.status,
            tag: input.tag,
            query: input.query,
            limit: input.limit,
          });
          return { total: challenges.length, challenges };
        },
      }),

      get_challenge: tool({
        description:
          "Read one challenge in full: question, summary, all five brief sections, and the owner's status, tags, notes, comments and references.",
        inputSchema: z.object({ challenge: z.string().describe("A challenge code such as EAG-01, or its id") }),
        execute: async ({ challenge }) => {
          const workspace = await readWorkspace();
          const detail = challengeDetail(workspace, challenge);
          if (!detail) return { error: `No challenge matches ${challenge}.` };
          return detail;
        },
      }),

      search_workspace: tool({
        description:
          "Search across the briefs, notes, comments, references and tags. Returns matching challenges with a short excerpt.",
        inputSchema: z.object({ query: z.string().trim().min(1).max(300) }),
        execute: async ({ query }) => {
          const workspace = await readWorkspace();
          const results = searchWorkspace(workspace, query, 20);
          return { query, total: results.length, results };
        },
      }),

      workspace_stats: tool({
        description: "Get the review counts: reviewed, passed, longlist, shortlist, tags, notes and pending proposals.",
        inputSchema: z.object({}),
        execute: async () => {
          const workspace = await readWorkspace();
          return workspaceStats(workspace, catalog.challenges.length);
        },
      }),

      list_proposals: tool({
        description: "List proposed workspace changes that are waiting for the owner to confirm.",
        inputSchema: z.object({}),
        execute: async () => {
          const workspace = await readWorkspace();
          return { proposals: workspace.proposals.filter((proposal) => proposal.status === "pending") };
        },
      }),

      propose_changes: tool({
        description:
          "Propose a change to a challenge. This archives the proposal for the owner to confirm; it does not change the workspace. Use one call per coherent change.",
        inputSchema: z.object({
          challenge: z.string().describe("A challenge code such as EAG-01, or its id"),
          summary: z.string().max(500).optional().describe("One sentence the owner will see on the confirmation card"),
          changes: ChangeSetSchema.describe(
            "Fields to change. status, longlisted, shortlisted, addTags, removeTags, notes, addComments, addResources.",
          ),
        }),
        execute: async ({ challenge, summary, changes }) => {
          const found = findChallenge(challenge);
          if (!found) return { error: `No challenge matches ${challenge}.` };
          let proposal;
          await mutateWorkspace((draft) => {
            proposal = addProposal(draft, {
              challengeId: found.id,
              summary,
              changes,
              createdBy: "chat",
            });
          });
          return {
            proposal,
            note: "Waiting for the owner to confirm in the workspace. Do not say the change is applied.",
          };
        },
      }),
    },
  });
}


