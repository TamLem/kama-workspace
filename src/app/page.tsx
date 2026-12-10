import { catalog } from "@/lib/catalog";
import { SiteFooter, SiteHeader } from "@/components/site-header";

export const metadata = {
  title: "KAMA 2026 · Challenge briefs",
  description: "All 21 published KAMA 2026 challenge briefs across eight Ethiopian enterprises.",
};

function deadlineLabel(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

export default function HomePage() {
  const totalSections = catalog.challenges.reduce((count, challenge) => count + challenge.sections.length, 0);

  return (
    <>
      <SiteHeader />
      <main className="landing">
        <section className="hero">
          <div>
            <div className="eyebrow">KAMA 2026 · Round 1 · {catalog.cohort}</div>
            <h1>
              Read the briefs.
              <br />
              Find the <em>one</em> worth building.
            </h1>
            <p className="hero-copy">
              Twenty-one published challenges from eight Ethiopian enterprises. Read the full briefs, keep working
              notes, build a longlist and shortlist, then ask the workspace agent to compare, summarise, and help you
              think it through.
            </p>
            <div className="hero-actions">
              <a className="button primary" href="#briefs">
                Browse the 21 briefs
              </a>
              <a className="button" href="/workspace">
                Open the review workspace
              </a>
            </div>
          </div>
          <div className="hero-stats" aria-label="Workspace facts">
            <div className="stat-card">
              <strong>{catalog.challenges.length}</strong>
              <span>published challenges</span>
            </div>
            <div className="stat-card">
              <strong>{catalog.enterprises.length}</strong>
              <span>enterprise partners</span>
            </div>
            <div className="stat-card">
              <strong>{totalSections}</strong>
              <span>brief sections to read</span>
            </div>
            <div className="stat-card">
              <strong>{deadlineLabel(catalog.deadline)}</strong>
              <span>application deadline</span>
            </div>
          </div>
        </section>

        <section className="section-block" id="enterprises">
          <div className="section-heading">
            <div>
              <div className="eyebrow">The partners</div>
              <h2>Eight enterprises, one cohort</h2>
            </div>
            <p>Every brief belongs to one enterprise. Open a partner to jump to its challenges.</p>
          </div>
          <div className="enterprise-grid">
            {catalog.enterprises.map((enterprise) => (
              <a className="enterprise-card" href={`#${enterprise.code}`} key={enterprise.id}>
                <span className="code">{enterprise.code}</span>
                <strong>{enterprise.name}</strong>
                <span>
                  {enterprise.sector} · {enterprise.count} challenges
                </span>
              </a>
            ))}
          </div>
        </section>

        <section className="section-block" id="briefs">
          <div className="section-heading">
            <div>
              <div className="eyebrow">The briefs</div>
              <h2>All {catalog.challenges.length} challenges</h2>
            </div>
            <p>
              Saved from KAMA Ethiopia on 28 November 2026.{" "}
              <a href="/llms.txt">Agent index</a>
            </p>
          </div>

          {catalog.enterprises.map((enterprise) => {
            const challenges = catalog.challenges.filter((challenge) => challenge.enterpriseId === enterprise.id);
            if (!challenges.length) return null;
            return (
              <div className="section-block" id={enterprise.code} key={enterprise.id}>
                <div className="section-heading">
                  <div>
                    <div className="eyebrow">
                      {enterprise.code} · {enterprise.sector}
                    </div>
                    <h2>{enterprise.name}</h2>
                  </div>
                  <p>{challenges.length} challenges</p>
                </div>
                <div className="challenge-grid">
                  {challenges.map((challenge) => (
                    <a className="challenge-card" href={`/challenges/${challenge.code}`} key={challenge.id}>
                      <div className="card-meta">
                        <span className="code">{challenge.code}</span>
                        <span>·</span>
                        <span>{challenge.sector}</span>
                      </div>
                      <h3>{challenge.title}</h3>
                      <p>{challenge.question}</p>
                      <div className="card-foot">
                        <span>Read the full brief</span>
                        <span aria-hidden="true">→</span>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            );
          })}
        </section>

        <section className="section-block" id="agent">
          <div className="section-heading">
            <div>
              <div className="eyebrow">Agent-native</div>
              <h2>One workspace for you and your agent</h2>
            </div>
          </div>
          <div className="challenge-grid">
            <article className="challenge-card">
              <div className="card-meta">
                <span className="code">01</span>
                <span>Readable</span>
              </div>
              <h3>Every brief has a Markdown mirror</h3>
              <p>
                Add <code>.md</code> to any brief URL, or send <code>Accept: text/markdown</code>, and an agent gets
                the same content with outlines, sections, and token budgets.
              </p>
            </article>
            <article className="challenge-card">
              <div className="card-meta">
                <span className="code">02</span>
                <span>Callable</span>
              </div>
              <h3>The same tools the UI uses</h3>
              <p>
                Search, read, tag, comment, and change review status through typed MCP tools at <code>/api/mcp</code>.
                Discovery is public; every call is authorized.
              </p>
            </article>
            <article className="challenge-card">
              <div className="card-meta">
                <span className="code">03</span>
                <span>Confirmed</span>
              </div>
              <h3>Writes wait for a person</h3>
              <p>
                In-app chat proposes changes to your workspace. Nothing is written until you confirm the proposal in
                the review pane.
              </p>
            </article>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
