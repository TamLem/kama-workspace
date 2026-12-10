import type { Metadata } from "@farm.js/core";
import { currentViewer } from "@/lib/authz";
import { readWorkspace } from "@/lib/store";
import { WorkspaceApp } from "@/components/workspace/workspace-app";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Icon } from "@/components/icons";

export const metadata: Metadata = {
  title: "Review workspace",
  robots: { index: false, follow: false },
};

export default async function WorkspacePage() {
  const viewer = await currentViewer();
  if (!viewer) {
    return (
      <>
        <SiteHeader />
        <main className="auth-page">
          <div className="auth-card">
            <div className="eyebrow">PRIVATE WORKSPACE</div>
            <h1>Sign in to review</h1>
            <p>
              The briefs are public. Your notes, comments, tags, and shortlist are private to the workspace owner.
            </p>
            <a className="button primary" href="/sign-in?next=%2Fworkspace">
              Sign in
            </a>
            <p className="auth-note">
              <Icon name="info" size={13} /> Access is limited to the owner email configured in{" "}
              <code>KAMA_OWNER_EMAIL</code>. A different account will see nothing here.
            </p>
          </div>
        </main>
        <SiteFooter />
      </>
    );
  }

  const workspace = await readWorkspace();
  return (
    <WorkspaceApp
      initialWorkspace={workspace}
      viewerEmail={viewer.email}
      agentConfigured={Boolean(process.env.KAMA_AGENT_TOKEN)}
    />
  );
}
