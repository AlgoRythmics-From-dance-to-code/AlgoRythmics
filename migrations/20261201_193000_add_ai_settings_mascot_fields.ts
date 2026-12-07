import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db, payload: _payload, req: _req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "ai_settings" ADD COLUMN IF NOT EXISTS "mascot_enabled" boolean DEFAULT true;
    ALTER TABLE "ai_settings" ADD COLUMN IF NOT EXISTS "mascot_max_messages_per_day" numeric DEFAULT 30;
    ALTER TABLE "ai_settings" ADD COLUMN IF NOT EXISTS "mascot_max_messages_per_phase" numeric DEFAULT 5;
    ALTER TABLE "ai_settings" ADD COLUMN IF NOT EXISTS "mascot_cooldown_seconds" numeric DEFAULT 8;
  `);
}

export async function down({ db, payload: _payload, req: _req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "ai_settings" DROP COLUMN IF EXISTS "mascot_enabled";
    ALTER TABLE "ai_settings" DROP COLUMN IF EXISTS "mascot_max_messages_per_day";
    ALTER TABLE "ai_settings" DROP COLUMN IF EXISTS "mascot_max_messages_per_phase";
    ALTER TABLE "ai_settings" DROP COLUMN IF EXISTS "mascot_cooldown_seconds";
  `);
}
