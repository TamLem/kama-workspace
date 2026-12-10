import type { Metadata } from "@farm.js/core";
import { AuthForm } from "@/components/auth-form";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default function SignInPage() {
  return (
    <>
      <SiteHeader />
      <main className="auth-page">
        <div className="auth-card">
          <div className="eyebrow">KAMA WORKSPACE</div>
          <h1>Sign in to review</h1>
          <p>Pick up your notes, tags, comments, longlist, and shortlist.</p>
          <AuthForm />
        </div>
      </main>
    </>
  );
}
