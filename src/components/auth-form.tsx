"use client";

import { useEffect, useState } from "react";
import { signIn, signUp } from "@farm.js/auth/client";

export function AuthForm() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [next, setNext] = useState("/workspace");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const target = new URLSearchParams(window.location.search).get("next");
    if (target && target.startsWith("/")) setNext(target);
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result =
        mode === "signin"
          ? await signIn({ email, password })
          : await signUp({ name: name.trim() || email.split("@")[0], email, password });
      if (result.error) {
        setError(result.error.message || "Could not sign in.");
        return;
      }
      window.location.assign(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <div className="auth-tabs" role="tablist" aria-label="Sign in or create an account">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          className={mode === "signin" ? "active" : ""}
          onClick={() => {
            setMode("signin");
            setError("");
          }}
        >
          Sign in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          className={mode === "signup" ? "active" : ""}
          onClick={() => {
            setMode("signup");
            setError("");
          }}
        >
          First time
        </button>
      </div>

      {mode === "signup" ? (
        <label>
          Name
          <input value={name} autoComplete="name" placeholder="Your name" onChange={(event) => setName(event.target.value)} />
        </label>
      ) : null}
      <label>
        Email
        <input
          type="email"
          required
          value={email}
          autoComplete="email"
          placeholder="you@example.com"
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label>
        Password
        <input
          type="password"
          required
          minLength={10}
          value={password}
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          placeholder="At least 10 characters"
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      {error ? <p className="form-error">{error}</p> : null}
      <button className="button primary" type="submit" disabled={busy}>
        {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create the owner account"}
      </button>
      <p className="auth-note">
        The account must use the email in <code>KAMA_OWNER_EMAIL</code>. Sign-up is only needed once; after that,
        sign in with the same account.
      </p>
    </form>
  );
}
