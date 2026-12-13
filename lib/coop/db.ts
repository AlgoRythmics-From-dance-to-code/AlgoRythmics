import 'server-only';
import { Pool } from 'pg';
import type {
  CoopDifficulty,
  CoopGameType,
  CoopRoomRow,
  CoopRoomStateJson,
  CoopRoomStatus,
} from './types';

declare global {
  var __coopPgPool: Pool | undefined;
  var __coopTableReady: Promise<void> | undefined;
}

function getPool(): Pool {
  if (!globalThis.__coopPgPool) {
    const rawUrl = process.env.DATABASE_URL || '';
    const connectionString = rawUrl.replace(
      /(sslmode=)(require|prefer|verify-ca)/,
      '$1verify-full',
    );
    globalThis.__coopPgPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 10000,
    });
  }
  return globalThis.__coopPgPool;
}

async function ensureCoopTable(): Promise<void> {
  if (!globalThis.__coopTableReady) {
    const pool = getPool();
    globalThis.__coopTableReady = pool
      .query(
        `CREATE TABLE IF NOT EXISTS "coop_rooms" (
          "id" serial PRIMARY KEY NOT NULL,
          "code" varchar(16) NOT NULL,
          "game_type" varchar(32) NOT NULL,
          "difficulty" varchar(16) DEFAULT 'easy' NOT NULL,
          "status" varchar(16) DEFAULT 'lobby' NOT NULL,
          "version" integer DEFAULT 1 NOT NULL,
          "host_user_id" varchar(64) NOT NULL,
          "state_json" jsonb NOT NULL,
          "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
          "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
          "expires_at" timestamp(3) with time zone DEFAULT (now() + interval '24 hours') NOT NULL
        );
        CREATE UNIQUE INDEX IF NOT EXISTS "coop_rooms_code_idx" ON "coop_rooms" USING btree ("code");
        CREATE INDEX IF NOT EXISTS "coop_rooms_expires_at_idx" ON "coop_rooms" USING btree ("expires_at");
        CREATE INDEX IF NOT EXISTS "coop_rooms_status_idx" ON "coop_rooms" USING btree ("status");`,
      )
      .then(() => undefined)
      .catch((err) => {
        globalThis.__coopTableReady = undefined;
        throw err;
      });
  }
  await globalThis.__coopTableReady;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return `ALGO-${suffix}`;
}

export function normalizeRoomCode(raw: string): string {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
  if (cleaned.length === 4 && !cleaned.includes('-')) {
    return `ALGO-${cleaned}`;
  }
  return cleaned;
}

export async function cleanupExpiredRooms(): Promise<void> {
  try {
    const pool = getPool();
    await pool.query(`DELETE FROM "coop_rooms" WHERE "expires_at" < NOW()`);
  } catch {
    // Non-critical housekeeping
  }
}

export async function createRoom(params: {
  gameType: CoopGameType;
  difficulty: CoopDifficulty;
  hostUserId: string;
  stateJson: CoopRoomStateJson;
}): Promise<CoopRoomRow> {
  await ensureCoopTable();
  const pool = getPool();

  // Opportunistically clean up expired rooms (~10% of creates)
  if (Math.random() < 0.1) {
    void cleanupExpiredRooms();
  }

  for (let attempt = 0; attempt < 6; attempt++) {
    const code = generateRoomCode();
    try {
      const res = await pool.query<CoopRoomRow>(
        `INSERT INTO "coop_rooms" ("code", "game_type", "difficulty", "status", "version", "host_user_id", "state_json")
         VALUES ($1, $2, $3, 'lobby', 1, $4, $5::jsonb)
         RETURNING *`,
        [
          code,
          params.gameType,
          params.difficulty,
          params.hostUserId,
          JSON.stringify(params.stateJson),
        ],
      );
      return res.rows[0];
    } catch (err: unknown) {
      const pgErr = err as { code?: string };
      if (pgErr?.code === '23505') continue; // unique code collision -> retry
      throw err;
    }
  }

  throw new Error('Could not generate a unique room code');
}

export async function getRoomByCode(rawCode: string): Promise<CoopRoomRow | null> {
  const code = normalizeRoomCode(rawCode);
  if (!code || code.length > 16) return null;
  await ensureCoopTable();
  const pool = getPool();
  const res = await pool.query<CoopRoomRow>(
    `SELECT * FROM "coop_rooms" WHERE "code" = $1 AND "expires_at" > NOW() LIMIT 1`,
    [code],
  );
  return res.rows[0] ?? null;
}

export async function updateRoomOptimistic(params: {
  code: string;
  expectedVersion: number;
  status?: CoopRoomStatus;
  difficulty?: CoopDifficulty;
  gameType?: CoopGameType;
  stateJson: CoopRoomStateJson;
}): Promise<CoopRoomRow | null> {
  const pool = getPool();
  const res = await pool.query<CoopRoomRow>(
    `UPDATE "coop_rooms"
     SET "status" = COALESCE($3, "status"),
         "difficulty" = COALESCE($4, "difficulty"),
         "game_type" = COALESCE($5, "game_type"),
         "state_json" = $6::jsonb,
         "version" = "version" + 1,
         "updated_at" = NOW()
     WHERE "code" = $1 AND "version" = $2
     RETURNING *`,
    [
      params.code,
      params.expectedVersion,
      params.status ?? null,
      params.difficulty ?? null,
      params.gameType ?? null,
      JSON.stringify(params.stateJson),
    ],
  );
  return res.rows[0] ?? null;
}
