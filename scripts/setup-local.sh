#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is required. Install Node 22.13 or newer." >&2
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "Installing dependencies..."
  pnpm install
fi

if [ ! -f .env.local ]; then
  AUTH_SECRET=$(node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))")
  AGENT_TOKEN=$(node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))")
  cat > .env.local <<EOF
# Local development. Never commit this file.
DATABASE_URL=postgres://kama:kama@127.0.0.1:55432/kama
FARM_AUTH_SECRET=${AUTH_SECRET}
FARM_AUTH_URL=http://localhost:3000
KAMA_AGENT_TOKEN=${AGENT_TOKEN}

# Optional: set this to enforce one owner email locally.
# KAMA_OWNER_EMAIL=you@example.com

# Optional: Vercel AI Gateway key for the in-app agent.
# AI_GATEWAY_API_KEY=
# AI_MODEL=anthropic/claude-sonnet-5.5
EOF
  echo "Wrote .env.local with fresh secrets."
else
  echo "Keeping the existing .env.local."
fi

if ! command -v docker >/dev/null 2>&1; then
  echo
  echo "Docker is not installed."
  echo "Either install Docker, or point DATABASE_URL at your own Postgres and run:"
  echo "  pnpm db:migrate"
  exit 1
fi

echo "Starting local Postgres..."
docker compose up -d postgres

echo "Waiting for Postgres..."
for _ in $(seq 1 30); do
  if docker compose exec -T postgres pg_isready -U kama -d kama >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

echo "Applying the auth schema..."
pnpm db:migrate

echo
echo "Ready. Run: pnpm dev"
echo "Then open http://localhost:3000/sign-in and choose First time."
