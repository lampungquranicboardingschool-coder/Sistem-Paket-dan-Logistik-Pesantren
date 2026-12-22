import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import { createSeedState } from './seed.ts';
import type { DatabaseState } from '../src/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const FALLBACK_FILE = path.join(DATA_DIR, 'lqbs_store.json');

let pgPool: Pool | null = null;
let memoryState: DatabaseState | null = null;
let writeQueue: Promise<void> = Promise.resolve();
let initialized = false;

function hasNeonUrl(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && !url.includes('NEON_POOLED_CONNECTION_STRING') && /^postgres(ql)?:\/\//i.test(url));
}

function getPool(): Pool {
  if (!pgPool) {
    pgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: true },
      max: 5,
      connectionTimeoutMillis: 6000,
      idleTimeoutMillis: 30000,
    });
  }
  return pgPool;
}

async function ensureNeonTables(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS lqbs_state_snapshots (
      key TEXT PRIMARY KEY,
      payload JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id TEXT,
      description TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

function readLocalFile(): DatabaseState | null {
  try {
    if (fs.existsSync(FALLBACK_FILE)) {
      const raw = fs.readFileSync(FALLBACK_FILE, 'utf-8');
      return JSON.parse(raw) as DatabaseState;
    }
  } catch (err) {
    console.error('Failed to read local data store:', err);
  }
  return null;
}

function writeLocalFile(state: DatabaseState): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${FALLBACK_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf-8');
    fs.renameSync(tmp, FALLBACK_FILE);
  } catch (err) {
    console.error('Failed to persist local data store:', err);
  }
}

export async function initDatabase(): Promise<DatabaseState> {
  if (initialized && memoryState) return memoryState;

  if (hasNeonUrl()) {
    try {
      const pool = getPool();
      await ensureNeonTables(pool);
      const res = await pool.query<{ payload: DatabaseState }>(
        'SELECT payload FROM lqbs_state_snapshots WHERE key = $1',
        ['main']
      );
      if (
        res.rows.length > 0 &&
        res.rows[0].payload &&
        Array.isArray(res.rows[0].payload.users) &&
        res.rows[0].payload.users.length > 0
      ) {
        memoryState = res.rows[0].payload;
      } else {
        memoryState = createSeedState();
        await pool.query(
          `INSERT INTO lqbs_state_snapshots (key, payload, updated_at)
           VALUES ($1, $2::jsonb, NOW())
           ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
          ['main', JSON.stringify(memoryState)]
        );
      }
      initialized = true;
      return memoryState;
    } catch (err) {
      console.error('Neon PostgreSQL connection failed, falling back to local persistence:', err);
    }
  }

  const loaded = readLocalFile();
  if (loaded) {
    memoryState = loaded;
  } else {
    memoryState = createSeedState();
    writeLocalFile(memoryState);
  }
  initialized = true;
  return memoryState;
}

export function getStateSync(): DatabaseState {
  if (!memoryState) {
    const loaded = readLocalFile();
    memoryState = loaded || createSeedState();
    initialized = true;
  }
  return memoryState;
}

/**
 * Execute an atomic state mutation inside a serialized queue (and SQL transaction when Neon is configured).
 */
export async function mutateState<T>(
  mutator: (draft: DatabaseState) => T,
  auditInsert?: { id: string; actorName: string; actorRole: string; action: string; entity: string; entityId?: string; description: string; createdAt: string }
): Promise<T> {
  let result!: T;
  let mutationError: unknown = null;

  writeQueue = writeQueue.then(async () => {
    try {
      const state = await initDatabase();
      result = mutator(state);

      if (hasNeonUrl()) {
        const pool = getPool();
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          await client.query(
            `INSERT INTO lqbs_state_snapshots (key, payload, updated_at)
             VALUES ($1, $2::jsonb, NOW())
             ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
            ['main', JSON.stringify(state)]
          );
          if (auditInsert) {
            await client.query(
              `INSERT INTO audit_logs (id, actor_name, actor_role, action, entity, entity_id, description, created_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
              [
                auditInsert.id,
                auditInsert.actorName,
                auditInsert.actorRole,
                auditInsert.action,
                auditInsert.entity,
                auditInsert.entityId || null,
                auditInsert.description,
                auditInsert.createdAt,
              ]
            );
          }
          await client.query('COMMIT');
        } catch (dbErr) {
          await client.query('ROLLBACK');
          throw dbErr;
        } finally {
          client.release();
        }
      } else {
        writeLocalFile(state);
      }
    } catch (err) {
      mutationError = err;
    }
  });

  await writeQueue;
  if (mutationError) throw mutationError;
  return result;
}
