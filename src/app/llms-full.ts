import type { MetadataRoute } from "@farm.js/core";
import { catalog } from "@/lib/catalog";

export default function llmsFull({ request }: MetadataRoute.LlmsTxtContext): MetadataRoute.LlmsTxt {
  const origin = new URL(request.url).origin;
  return {
    title: "KAMA 2026 challenge briefs",
    summary: "Every published KAMA 2026 challenge brief, in Markdown.",
    details:
      "Use this file to read the whole cohort once. Prefer /challenges/<code>.md?outline and ?section=<id> when you only need part of a brief.",
    sections: [
      {
        title: "Briefs",
        links: catalog.challenges.map((challenge) => ({
          title: `${challenge.code} · ${challenge.title}`,
          url: `${origin}/challenges/${challenge.code}.md`,
          description: `${challenge.sector} · ${challenge.enterprise}`,
        })),
      },
    ],
  };
}
