import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "coop_rooms" (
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
    CREATE INDEX IF NOT EXISTS "coop_rooms_status_idx" ON "coop_rooms" USING btree ("status");
  `);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP TABLE IF EXISTS "coop_rooms";
  `);
}
