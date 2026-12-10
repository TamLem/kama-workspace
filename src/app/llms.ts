import type { MetadataRoute } from "@farm.js/core";
import { catalog } from "@/lib/catalog";

export default function llms({ request, defaults }: MetadataRoute.LlmsTxtContext): MetadataRoute.LlmsTxt {
  const origin = new URL(request.url).origin;
  return {
    ...defaults,
    title: "KAMA 2026 challenge workspace",
    summary:
      "All 21 published KAMA 2026 challenge briefs, with a private review workspace for notes, tags, comments, longlists and shortlists.",
    details:
      "The briefs are public. The review workspace is private and requires sign-in. External agents use the MCP endpoint with a bearer token; writes are performed through the same typed tools as the UI.",
    sections: [
      {
        title: "Challenge briefs",
        links: catalog.challenges.map((challenge) => ({
          title: `${challenge.code} · ${challenge.title}`,
          url: `${origin}/challenges/${challenge.code}.md`,
          description: `${challenge.enterprise} — ${challenge.question}`,
        })),
      },
      {
        title: "Enterprises",
        links: catalog.enterprises.map((enterprise) => ({
          title: enterprise.name,
          url: `${origin}/#${enterprise.code}`,
          description: `${enterprise.sector} — ${enterprise.count} challenges`,
        })),
      },
      ...(defaults.sections ?? []),
    ],
  };
}
