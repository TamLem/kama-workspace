import { readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { catalog } from "./catalog";
import { emptyWorkspace, parseWorkspace } from "./validation";
import type { Workspace } from "./types";

const TABLE = "kama_workspace";
const ROW_ID = "kama";
const knownIds = new Set(catalog.challenges.map((challenge) => challenge.id));

type Driver = {
  kind: "postgres" | "sqlite";
  load(): Promise<{ revision: number; updatedAt: string | null; workspace: Workspace } | null>;
  revision(): Promise<number>;
  insert(workspace: Workspace): Promise<boolean>;
  save(expectedRevision: number, workspace: Workspace): Promise<boolean>;
};

let driverPromise: Promise<Driver> | null = null;

export function storageKind(): "postgres" | "sqlite" {
  return process.env.DATABASE_URL ? "postgres" : "sqlite";
}

function createDriver(): Promise<Driver> {
  return process.env.DATABASE_URL ? createPostgresDriver(process.env.DATABASE_URL) : createSqliteDriver();
}

async function getDriver(): Promise<Driver> {
  driverPromise ??= createDriver();
  return driverPromise;
}

export async function readWorkspace(): Promise<Workspace> {
  const driver = await getDriver();
  const existing = await driver.load();
  if (existing) return existing.workspace;

  const seed = await loadSeed();
  const inserted = await driver.insert(seed);
  if (inserted) return seed;

  const raced = await driver.load();
  if (!raced) throw new Error("Cannot initialise the workspace store.");
  return raced.workspace;
}

/** Cheap check used by the browser's live-sync poll. */
export async function readWorkspaceRevision(): Promise<number> {
  return (await getDriver()).revision();
}

/**
 * Apply a mutation with optimistic concurrency. The mutator receives a clone and
 * may change it freely; the write only lands if no other writer moved the revision.
 */
export async function mutateWorkspace(mutator: (workspace: Workspace) => void): Promise<Workspace> {
  const driver = await getDriver();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const current = await readWorkspace();
    const draft = structuredClone(current);
    mutator(draft);
    draft.version = 1;
    draft.revision = current.revision + 1;
    draft.updatedAt = new Date().toISOString();
    if (await driver.save(current.revision, draft)) return draft;
  }
  throw new Error("The workspace changed in another tab. Reload and try again.");
}

export async function replaceWorkspace(workspace: Workspace): Promise<Workspace> {
  return mutateWorkspace((draft) => {
    draft.challenges = workspace.challenges;
    draft.proposals = workspace.proposals;
  });
}

async function loadSeed(): Promise<Workspace> {
  const candidates = [
    process.env.KAMA_SEED_FILE,
    resolve(process.cwd(), ".farm", "seed-workspace.json"),
  ].filter(Boolean) as string[];

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(readFileSync(candidate, "utf8"));
      const workspace = parseWorkspace(parsed, knownIds);
      return { ...workspace, revision: 0, updatedAt: null };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
      console.warn(`[kama] Ignoring seed ${candidate}: ${(error as Error).message}`);
    }
  }
  return emptyWorkspace();
}

async function createSqliteDriver(): Promise<Driver> {
  const { DatabaseSync } = await import("node:sqlite");
  const path = process.env.KAMA_DB_PATH ?? resolve(process.cwd(), ".farm", "kama.sqlite");
  await mkdir(dirname(path), { recursive: true });
  const database = new DatabaseSync(path);
  database.exec(`
    create table if not exists ${TABLE} (
      id text primary key,
      revision integer not null,
      updated_at text,
      data text not null
    )
  `);

  return {
    kind: "sqlite",
    async load() {
      const row = database
        .prepare(`select revision, updated_at, data from ${TABLE} where id = ?`)
        .get(ROW_ID) as { revision: number; updated_at: string | null; data: string } | undefined;
      if (!row) return null;
      const workspace = parseWorkspace(JSON.parse(row.data), knownIds);
      return {
        revision: Number(row.revision),
        updatedAt: row.updated_at,
        workspace: { ...workspace, revision: Number(row.revision), updatedAt: row.updated_at },
      };
    },
    async revision() {
      const row = database
        .prepare(`select revision from ${TABLE} where id = ?`)
        .get(ROW_ID) as { revision: number } | undefined;
      return row ? Number(row.revision) : 0;
    },
    async insert(workspace) {
      const result = database
        .prepare(`insert or ignore into ${TABLE} (id, revision, updated_at, data) values (?, ?, ?, ?)`)
        .run(ROW_ID, workspace.revision, workspace.updatedAt, JSON.stringify(workspace));
      return Number(result.changes) > 0;
    },
    async save(expectedRevision, workspace) {
      const result = database
        .prepare(`update ${TABLE} set revision = ?, updated_at = ?, data = ? where id = ? and revision = ?`)
        .run(workspace.revision, workspace.updatedAt, JSON.stringify(workspace), ROW_ID, expectedRevision);
      return Number(result.changes) > 0;
    },
  };
}

function postgresSsl(url: string): false | { rejectUnauthorized: boolean } {
  if (/sslmode=disable/i.test(url)) return false;
  if (/sslmode=(require|verify-ca|verify-full)/i.test(url)) return { rejectUnauthorized: false };
  try {
    const host = new URL(url).hostname;
    if (host === "localhost" || host === "127.0.0.1" || host === "::1") return false;
  } catch {
    // Fall through to TLS for an unparseable remote URL.
  }
  return { rejectUnauthorized: false };
}

async function createPostgresDriver(url: string): Promise<Driver> {
  const { Pool } = await import("pg");
  const pool = new Pool({
    connectionString: url,
    max: 5,
    ssl: postgresSsl(url),
  });

  await pool.query(`
    create table if not exists ${TABLE} (
      id text primary key,
      revision integer not null,
      updated_at timestamptz,
      data jsonb not null
    )
  `);

  return {
    kind: "postgres",
    async load() {
      const result = await pool.query(`select revision, updated_at, data from ${TABLE} where id = $1`, [ROW_ID]);
      const row = result.rows[0] as { revision: number; updated_at: Date | string | null; data: unknown } | undefined;
      if (!row) return null;
      const updatedAt = row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at;
      const workspace = parseWorkspace(row.data, knownIds);
      return {
        revision: Number(row.revision),
        updatedAt,
        workspace: { ...workspace, revision: Number(row.revision), updatedAt },
      };
    },
    async revision() {
      const result = await pool.query(`select revision from ${TABLE} where id = $1`, [ROW_ID]);
      const row = result.rows[0] as { revision: number } | undefined;
      return row ? Number(row.revision) : 0;
    },
    async insert(workspace) {
      const result = await pool.query(
        `insert into ${TABLE} (id, revision, updated_at, data) values ($1, $2, $3, $4::jsonb) on conflict (id) do nothing`,
        [ROW_ID, workspace.revision, workspace.updatedAt, JSON.stringify(workspace)],
      );
      return (result.rowCount ?? 0) > 0;
    },
    async save(expectedRevision, workspace) {
      const result = await pool.query(
        `update ${TABLE} set revision = $1, updated_at = $2, data = $3::jsonb where id = $4 and revision = $5`,
        [workspace.revision, workspace.updatedAt, JSON.stringify(workspace), ROW_ID, expectedRevision],
      );
      return (result.rowCount ?? 0) > 0;
    },
  };
}
