"use client";

import { signOut } from "@farm.js/auth/client";
import { Icon, type IconName } from "@/components/icons";
import type { Catalog } from "@/lib/types";
import type { ChallengeView } from "@/lib/queries";
import type { WorkspaceStats } from "@/lib/workspace";

const views: Array<{ id: ChallengeView; label: string; icon: IconName; count: (stats: WorkspaceStats) => number }> = [
  { id: "all", label: "All challenges", icon: "grid", count: (stats) => stats.total },
  { id: "longlist", label: "Longlist", icon: "flag", count: (stats) => stats.longlisted },
  { id: "shortlist", label: "Shortlist", icon: "bookmark", count: (stats) => stats.shortlisted },
  { id: "reviewed", label: "Reviewed", icon: "check", count: (stats) => stats.reviewed },
  { id: "passed", label: "Passed", icon: "archive", count: (stats) => stats.passed },
];

export function WorkspaceSidebar({
  catalog,
  stats,
  view,
  enterprise,
  agentConfigured,
  onView,
  onEnterprise,
}: {
  catalog: Catalog;
  stats: WorkspaceStats;
  view: ChallengeView;
  enterprise: string;
  agentConfigured: boolean;
  onView: (view: ChallengeView) => void;
  onEnterprise: (id: string) => void;
}) {
  return (
    <aside className="sidebar" aria-label="Workspace navigation">
      <a className="brand" href="/" aria-label="KAMA home">
        <img src="/favicon.svg" alt="" width={30} height={30} />
        <span>
          kama<span className="brand-dot">.</span>
        </span>
      </a>
      <div className="workspace-label">PERSONAL WORKSPACE</div>
      <div className="cohort">
        <span className="cohort-icon">K1</span>
        <div>
          <strong>Round 1</strong>
          <span>KAMA 2026</span>
        </div>
      </div>
      <div className="nav-label">WORKSPACE</div>
      <nav aria-label="Challenge views">
        {views.map((item) => (
          <button
            className={`nav-item ${view === item.id ? "active" : ""}`}
            data-view={item.id}
            key={item.id}
            type="button"
            aria-current={view === item.id ? "page" : undefined}
            onClick={() => onView(item.id)}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
            <span className="count">{item.count(stats)}</span>
          </button>
        ))}
      </nav>
      <div className="nav-label enterprise-label">
        ENTERPRISES
        {enterprise ? (
          <button className="text-button" type="button" onClick={() => onEnterprise("")}>
            Clear
          </button>
        ) : null}
      </div>
      <nav aria-label="Filter by enterprise">
        {catalog.enterprises.map((item) => (
          <button
            className={`nav-item enterprise-item ${enterprise === item.id ? "active" : ""}`}
            key={item.id}
            type="button"
            aria-pressed={enterprise === item.id}
            onClick={() => onEnterprise(enterprise === item.id ? "" : item.id)}
          >
            <span className="enterprise-code">{item.code === "FAYDAVERSE" ? "FVD" : item.code === "TOPPAN" ? "TPN" : item.code}</span>
            <span className="enterprise-name">{item.name}</span>
            <span className="count">{item.count}</span>
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <span className="label">APPLICATION DEADLINE</span>
        <strong>7 January 2027</strong>
        <a href="https://apply.kama.et/apply/cohorts/kama-cohort-1" target="_blank" rel="noreferrer">
          Open KAMA application
        </a>
        <span className="local-note">
          <span className="status-dot" /> {agentConfigured ? "Agent tools enabled" : "Agent token not set"}
        </span>
        <button
          className="text-button"
          type="button"
          onClick={async () => {
            await signOut();
            window.location.assign("/");
          }}
        >
          Sign out
        </button>
      </div>
    </aside>
  );
}
