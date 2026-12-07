import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db, payload: _payload, req: _req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TYPE "public"."enum_learning_events_tab" ADD VALUE IF NOT EXISTS 'order';
  ALTER TYPE "public"."enum_learning_events_tab" ADD VALUE IF NOT EXISTS 'match';
  ALTER TYPE "public"."enum_learning_events_tab" ADD VALUE IF NOT EXISTS 'gap-fill';
  ALTER TYPE "public"."enum_learning_events_tab" ADD VALUE IF NOT EXISTS 'debug';

  DO $$ BEGIN
    CREATE TYPE "public"."enum_search_analytics_language" AS ENUM('en', 'hu', 'ro');
  EXCEPTION
    WHEN duplicate_object THEN null;
  END $$;

  ALTER TABLE "learning_events" ALTER COLUMN "algorithm_id" DROP NOT NULL;
  ALTER TABLE "learning_events" ALTER COLUMN "tab" DROP NOT NULL;
  ALTER TABLE "learning_events" ADD COLUMN IF NOT EXISTS "course_id" varchar;
  CREATE INDEX IF NOT EXISTS "learning_events_course_id_idx" ON "learning_events" USING btree ("course_id");

  CREATE TABLE IF NOT EXISTS "search_analytics" (
    "id" serial PRIMARY KEY NOT NULL,
    "query" varchar NOT NULL,
    "user_id" integer,
    "results_count" numeric NOT NULL,
    "language" "enum_search_analytics_language" NOT NULL,
    "category" varchar,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'search_analytics_user_id_users_id_fk') THEN
      ALTER TABLE "search_analytics" ADD CONSTRAINT "search_analytics_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
    END IF;
  END $$;

  CREATE INDEX IF NOT EXISTS "search_analytics_query_idx" ON "search_analytics" USING btree ("query");
  CREATE INDEX IF NOT EXISTS "search_analytics_user_idx" ON "search_analytics" USING btree ("user_id");
  CREATE INDEX IF NOT EXISTS "search_analytics_updated_at_idx" ON "search_analytics" USING btree ("updated_at");
  CREATE INDEX IF NOT EXISTS "search_analytics_created_at_idx" ON "search_analytics" USING btree ("created_at");

  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "search_analytics_id" integer;

  DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payload_locked_documents_rels_search_analytics_fk') THEN
      ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_search_analytics_fk" FOREIGN KEY ("search_analytics_id") REFERENCES "public"."search_analytics"("id") ON DELETE cascade ON UPDATE no action;
    END IF;
  END $$;

  CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_search_analytics_id_idx" ON "payload_locked_documents_rels" USING btree ("search_analytics_id");
  `);
}

export async function down({ db, payload: _payload, req: _req }: MigrateDownArgs): Promise<void> {
  // Note: This is an idempotent schema-completeness migration.
  // - `search_analytics` and `enum_search_analytics_language` may pre-exist from earlier migrations,
  //   so they are intentionally preserved on rollback to avoid destructive data loss.
  // - PostgreSQL enum additions (`ALTER TYPE ... ADD VALUE`) are intentionally irreversible.
  // - `learning_events.algorithm_id` / `tab` nullability is preserved to avoid failing on rows
  //   already recorded with NULL values.
  await db.execute(sql`
  DROP INDEX IF EXISTS "learning_events_course_id_idx";
  ALTER TABLE "learning_events" DROP COLUMN IF EXISTS "course_id";
  `);
}
