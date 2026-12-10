import { createEndpoint } from "@farm.js/core/api";
import { z } from "zod";
import { recordFor, requireChallenge } from "@/lib/catalog";
import { requireOwner } from "@/lib/authz";
import { mutationResult } from "@/lib/api-helpers";
import { mutateWorkspace, readWorkspace } from "@/lib/store";

const link = z
  .string()
  .max(4_000)
  .optional()
  .default("")
  .refine((value) => value === "" || /^https?:\/\//i.test(value), "Links must start with http:// or https://.");

export const POST = createEndpoint(
  {
    method: "POST",
    body: z
      .object({
        challenge: z.string().min(1).max(100),
        action: z.enum(["add", "update", "delete"]),
        referenceId: z.string().max(100).optional(),
        title: z.string().trim().min(1).max(200).optional(),
        url: link,
        detail: z.string().max(20_000).optional().default(""),
      })
      .superRefine((value, ctx) => {
        if (value.action !== "delete" && !value.title) {
          ctx.addIssue({ code: "custom", message: "A reference needs a title." });
        }
        if (value.action !== "add" && !value.referenceId) {
          ctx.addIssue({ code: "custom", message: "Choose a reference to update or delete." });
        }
      }),
    middleware: [requireOwner],
    mcp: {
      name: "edit_references",
      description: "Add, update or delete supporting information and reference links on a challenge. Arguments: { body: { challenge, action, referenceId?, title?, url?, detail? } }.",
      destructiveHint: true,
      idempotentHint: false,
    },
  },
  async ({ body, request }) => {
    const challenge = requireChallenge(body.challenge);
    if (body.action !== "add") {
      const current = await readWorkspace();
      const exists = recordFor(current, challenge.id).resources.some((item) => item.id === body.referenceId);
      if (!exists) return Response.json({ error: "Reference not found." }, { status: 404 });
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
        record.resources.push({
          id: crypto.randomUUID(),
          title: body.title!.trim(),
          url: body.url,
          detail: body.detail,
        });
        applied = "Reference added";
      } else if (body.action === "update") {
        const reference = record.resources.find((item) => item.id === body.referenceId);
        if (reference) {
          reference.title = body.title!.trim();
          reference.url = body.url;
          reference.detail = body.detail;
        }
        applied = "Reference updated";
      } else {
        const index = record.resources.findIndex((item) => item.id === body.referenceId);
        if (index >= 0) record.resources.splice(index, 1);
        applied = "Reference removed";
      }
    });
    return mutationResult(request, workspace, applied);
  },
);
