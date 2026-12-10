import { defineConfig } from "@farm.js/core";
import { devtools } from "@farm.js/devtools";
import { authorizeAgent } from "./src/lib/authz";

export default defineConfig({
  plugins: [devtools()],
  theme: {
    default: "light",
  },
  auth: {
    enabled: true,
    appName: "KAMA workspace",
    emailAndPassword: {
      minPasswordLength: 10,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
  },
  deploy: {
    target: "vercel",
  },
  server: {
    trustProxy: true,
  },
  mcp: {
    name: "kama-workspace",
    title: "KAMA workspace",
    description: "Read the KAMA 2026 challenge briefs and update a private review workspace.",
    authorize: authorizeAgent,
  },
  md: {
    expose: ["/", "/challenges/[code]"],
    cache: 60,
  },
  agent: {
    llmsTxt: {
      include: ["/", "/challenges/[code]"],
      full: true,
    },
    sitemap: true,
  },
});
