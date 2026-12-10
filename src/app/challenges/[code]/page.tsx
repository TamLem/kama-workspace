import type { Metadata, PageProps } from "@farm.js/core";
import { notFound } from "@farm.js/core";
import { catalog, findChallenge } from "@/lib/catalog";
import { Icon, type IconName } from "@/components/icons";
import { Paragraphs } from "@/components/markdown";
import { SiteFooter, SiteHeader } from "@/components/site-header";

const sectionIcons: IconName[] = ["file", "target", "check", "building", "clock"];
const sectionLabels = ["Context", "Outcome", "Requirements", "Support", "Timeline"];

export const dynamic = "force-static";

export function generateStaticParams() {
  return catalog.challenges.map((challenge) => ({ code: challenge.code }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const challenge = findChallenge(String(params.code ?? ""));
  if (!challenge) return { title: "Challenge not found" };
  return {
    title: `${challenge.code} · ${challenge.title}`,
    description: challenge.summary,
  };
}

export default async function ChallengePage({ params }: PageProps) {
  const challenge = findChallenge(String(params.code ?? ""));
  if (!challenge) notFound();

  const enterprise = catalog.enterprises.find((item) => item.id === challenge.enterpriseId);
  const workspaceHref = `/workspace#${challenge.id}`;

  return (
    <>
      <SiteHeader />
      <main className="brief-page">
        <a className="brief-back" href="/#briefs">
          <Icon name="previous" size={15} /> All challenges
        </a>

        <header className="brief-head">
          <div className="brief-meta">
            <span className="pill green">{challenge.code}</span>
            <span className="pill">{challenge.sector}</span>
            <span className="pill">{challenge.enterprise}</span>
          </div>
          <h1>{challenge.title}</h1>
          <p className="brief-question">{challenge.question}</p>
          <div className="brief-stats">
            <span className="pill">
              <Icon name="building" size={12} /> {enterprise?.name ?? challenge.enterprise}
            </span>
            <span className="pill">{challenge.sections.length} published sections</span>
            <span className="pill">
              <a href={`/challenges/${challenge.code}.md`}>Markdown</a>
            </span>
          </div>
          <div className="hero-actions">
            <a className="button primary" href={workspaceHref}>
              Open in the review workspace
            </a>
            <a className="button" href={challenge.sourceUrl} target="_blank" rel="noreferrer">
              <Icon name="link" size={15} /> Source brief
            </a>
          </div>
        </header>

        <nav className="section-nav" aria-label="Brief sections">
          {challenge.sections.map((section, index) => (
            <a href={`#section-${index}`} key={section.heading}>
              {sectionLabels[index] ?? section.heading}
            </a>
          ))}
        </nav>

        {challenge.sections.map((section, index) => (
          <section className="brief-section" id={`section-${index}`} key={section.heading}>
            <h2>
              <Icon name={sectionIcons[index] ?? "file"} size={17} />
              {section.heading}
            </h2>
            <Paragraphs text={section.text} />
          </section>
        ))}

        <p className="source-note">
          Full published web brief · Saved on 28 November 2026.
          <br />
          Source:{" "}
          <a href={challenge.sourceUrl} target="_blank" rel="noreferrer">
            KAMA Ethiopia
          </a>
          . Your notes are kept separately in the workspace. Check the source for later changes.
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
