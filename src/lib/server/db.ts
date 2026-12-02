import { connection } from "next/server";
import { SCHEMA_SQL } from "./schema";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;

interface Driver {
  query(text: string, params?: unknown[]): Promise<Row[]>;
}

export class DbNotConfiguredError extends Error {
  constructor() {
    super("DATABASE_URL is not set");
  }
}

const g = globalThis as unknown as {
  __ewDriver?: Promise<Driver>;
  __ewSchema?: Promise<void>;
};

export function databaseUrl(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL_UNPOOLED ||
    undefined
  );
}

async function createDriver(): Promise<Driver> {
  const url = databaseUrl();
  if (url) {
    const postgres = (await import("postgres")).default;
    const local = /localhost|127\.0\.0\.1/.test(url);
    const sql = postgres(url, {
      max: 3,
      idle_timeout: 20,
      connect_timeout: 15,
      ssl: local ? false : "require",
      onnotice: () => {},
    });
    return {
      async query(text, params = []) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const rows = await sql.unsafe(text, params as any[]);
        return Array.from(rows as unknown as Row[]);
      },
    };
  }
  // On Vercel a real Postgres database is required; locally we fall back to
  // an embedded PGlite database stored under .data/ so the app runs with no setup.
  if (process.env.VERCEL) throw new DbNotConfiguredError();
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.PGLITE_DIR || "./.data/pglite";
  const { mkdirSync } = await import("node:fs");
  mkdirSync(dir, { recursive: true });
  const db = new PGlite(dir);
  await db.waitReady;
  return {
    async query(text, params = []) {
      const res = await db.query<Row>(text, params as unknown[]);
      return res.rows;
    },
  };
}

async function driver(): Promise<Driver> {
  if (!g.__ewDriver) {
    g.__ewDriver = createDriver().catch((e) => {
      g.__ewDriver = undefined;
      throw e;
    });
  }
  return g.__ewDriver;
}

async function runSchema(d: Driver) {
  const statements = SCHEMA_SQL.split(/;\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (const stmt of statements) {
    try {
      await d.query(stmt);
    } catch (e) {
      // Concurrent cold starts can race on CREATE ... IF NOT EXISTS; retry once.
      const msg = String((e as Error).message || e);
      if (/already exists|duplicate key/i.test(msg)) continue;
      await new Promise((r) => setTimeout(r, 300));
      await d.query(stmt);
    }
  }
}

async function ready(): Promise<Driver> {
  const d = await driver();
  if (!g.__ewSchema) {
    g.__ewSchema = runSchema(d).catch((e) => {
      g.__ewSchema = undefined;
      throw e;
    });
  }
  await g.__ewSchema;
  return d;
}

/** Run a parameterised SQL query. Always request-time (never prerendered). */
export async function q<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  await connection();
  const d = await ready();
  return (await d.query(text, params)) as T[];
}

export async function one<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await q<T>(text, params);
  return rows[0] ?? null;
}
