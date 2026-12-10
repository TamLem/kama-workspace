export function SiteHeader() {
  return (
    <header className="site-header">
      <a className="brand" href="/" aria-label="KAMA home">
        <img src="/favicon.svg" alt="" width={30} height={30} />
        <span>
          kama<span className="brand-dot">.</span>
        </span>
      </a>
      <nav className="site-nav" aria-label="Main navigation">
        <a href="/#briefs">Briefs</a>
        <a href="/#enterprises">Enterprises</a>
        <a className="button small primary" href="/workspace">
          Workspace
        </a>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <span>KAMA 2026 · Round 1. Briefs saved from KAMA Ethiopia on 28 November 2026.</span>
        <span>
          <a href="https://apply.kama.et/apply/cohorts/kama-cohort-1" target="_blank" rel="noreferrer">
            KAMA application
          </a>
          {" · "}
          <a href="/challenges/EAG-01.md">Markdown briefs</a>
        </span>
      </div>
    </footer>
  );
}
