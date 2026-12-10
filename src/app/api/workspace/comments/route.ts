import { createEndpoint } from "@farm.js/core/api";
import { z } from "zod";
import { recordFor, requireChallenge } from "@/lib/catalog";
import { requireOwner } from "@/lib/authz";
import { mutationResult } from "@/lib/api-helpers";
import { mutateWorkspace, readWorkspace } from "@/lib/store";

const CommentAction = z.enum(["add", "update", "delete"]);

export const POST = createEndpoint(
  {
    method: "POST",
    body: z
      .object({
        challenge: z.string().min(1).max(100),
        action: CommentAction,
        commentId: z.string().max(100).optional(),
        text: z.string().trim().min(1).max(20_000).optional(),
      })
      .superRefine((value, ctx) => {
        if (value.action === "add" && !value.text) {
          ctx.addIssue({ code: "custom", message: "A new comment needs text." });
        }
        if (value.action !== "add" && !value.commentId) {
          ctx.addIssue({ code: "custom", message: "Choose a comment to update or delete." });
        }
        if (value.action === "update" && !value.text) {
          ctx.addIssue({ code: "custom", message: "An updated comment needs text." });
        }
      }),
    middleware: [requireOwner],
    mcp: {
      name: "edit_comments",
      description: "Add, update or delete a dated comment on a challenge. Arguments: { body: { challenge, action, commentId?, text? } }.",
      destructiveHint: true,
      idempotentHint: false,
    },
  },
  async ({ body, request }) => {
    const challenge = requireChallenge(body.challenge);
    if (body.action !== "add") {
      const current = await readWorkspace();
      const exists = recordFor(current, challenge.id).comments.some((comment) => comment.id === body.commentId);
      if (!exists) return Response.json({ error: "Comment not found." }, { status: 404 });
    }

    let applied = "";
    const workspace = await mutateWorkspace((draft) => {
      const record = (draft.challenges[challenge.id] ??= {
        status: "unreviewed",
        shortlisted: false,
        longlisted: false,
        tags: [],
        notes: "",
        commentDraft: "",
        comments: [],
        resources: [],
      });
      if (body.action === "add") {
        record.comments.push({
          id: crypto.randomUUID(),
          text: body.text!.trim(),
          createdAt: new Date().toISOString(),
        });
        applied = "Comment added";
      } else if (body.action === "update") {
        const comment = record.comments.find((item) => item.id === body.commentId);
        if (comment) comment.text = body.text!.trim();
        applied = "Comment updated";
      } else {
        const index = record.comments.findIndex((item) => item.id === body.commentId);
        if (index >= 0) record.comments.splice(index, 1);
        applied = "Comment removed";
      }
    });
    return mutationResult(request, workspace, applied);
  },
);
