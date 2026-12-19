import { MigrationInterface, QueryRunner } from 'typeorm';

export class Phase1ExamEngineAndIntegrity1797600000000
  implements MigrationInterface
{
  name = 'Phase1ExamEngineAndIntegrity1797600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Negative marking & fractional marks on questions
    await queryRunner.query(
      `ALTER TABLE "questions" ALTER COLUMN "marks" TYPE numeric(6,2) USING "marks"::numeric(6,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE "questions" ALTER COLUMN "marks" SET DEFAULT 1`,
    );
    await queryRunner.query(
      `ALTER TABLE "questions" ADD COLUMN IF NOT EXISTS "negative_marks" numeric(5,2) NOT NULL DEFAULT 0`,
    );

    // 2. Exam settings & proctoring config on quiz_versions
    await queryRunner.query(
      `ALTER TABLE "quiz_versions" ADD COLUMN IF NOT EXISTS "default_negative_marks" numeric(5,2) NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_versions" ADD COLUMN IF NOT EXISTS "shuffle_questions" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_versions" ADD COLUMN IF NOT EXISTS "shuffle_options" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_versions" ADD COLUMN IF NOT EXISTS "strict_proctoring_enabled" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_versions" ADD COLUMN IF NOT EXISTS "max_tab_switches" integer`,
    );

    // 3. Decimal scoring & integrity summary fields on quiz_attempts
    await queryRunner.query(
      `ALTER TABLE "quiz_attempts" ALTER COLUMN "score" TYPE numeric(8,2) USING "score"::numeric(8,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_attempts" ALTER COLUMN "percentage" TYPE numeric(6,2) USING "percentage"::numeric(6,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_attempts" ADD COLUMN IF NOT EXISTS "negative_marks_deducted" numeric(8,2) DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_attempts" ADD COLUMN IF NOT EXISTS "tab_switch_count" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_attempts" ADD COLUMN IF NOT EXISTS "fullscreen_exit_count" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_attempts" ADD COLUMN IF NOT EXISTS "integrity_flagged" boolean NOT NULL DEFAULT false`,
    );

    // 4. Integrity event log table
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "public"."attempt_integrity_events_event_type_enum" AS ENUM (
          'tab_hidden',
          'window_blur',
          'fullscreen_exit',
          'copy_attempt',
          'paste_attempt',
          'context_menu'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "attempt_integrity_events" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "attempt_id" uuid NOT NULL,
        "event_type" "public"."attempt_integrity_events_event_type_enum" NOT NULL,
        "metadata" jsonb,
        "occurred_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_attempt_integrity_events_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_attempt_integrity_events_attempt_id" FOREIGN KEY ("attempt_id") REFERENCES "quiz_attempts"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_attempt_integrity_events_attempt_occurred" ON "attempt_integrity_events" ("attempt_id", "occurred_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_attempt_integrity_events_attempt_type" ON "attempt_integrity_events" ("attempt_id", "event_type")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_attempt_integrity_events_attempt_type"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_attempt_integrity_events_attempt_occurred"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "attempt_integrity_events"`);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."attempt_integrity_events_event_type_enum"`,
    );

    await queryRunner.query(
      `ALTER TABLE "quiz_attempts" DROP COLUMN IF EXISTS "integrity_flagged"`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_attempts" DROP COLUMN IF EXISTS "fullscreen_exit_count"`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_attempts" DROP COLUMN IF EXISTS "tab_switch_count"`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_attempts" DROP COLUMN IF EXISTS "negative_marks_deducted"`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_attempts" ALTER COLUMN "percentage" TYPE numeric(5,2) USING LEAST(GREATEST("percentage", -999.99), 999.99)::numeric(5,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_attempts" ALTER COLUMN "score" TYPE integer USING ROUND("score")::integer`,
    );

    await queryRunner.query(
      `ALTER TABLE "quiz_versions" DROP COLUMN IF EXISTS "max_tab_switches"`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_versions" DROP COLUMN IF EXISTS "strict_proctoring_enabled"`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_versions" DROP COLUMN IF EXISTS "shuffle_options"`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_versions" DROP COLUMN IF EXISTS "shuffle_questions"`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_versions" DROP COLUMN IF EXISTS "default_negative_marks"`,
    );

    await queryRunner.query(
      `ALTER TABLE "questions" DROP COLUMN IF EXISTS "negative_marks"`,
    );
    await queryRunner.query(
      `ALTER TABLE "questions" ALTER COLUMN "marks" TYPE integer USING ROUND("marks")::integer`,
    );
    await queryRunner.query(
      `ALTER TABLE "questions" ALTER COLUMN "marks" SET DEFAULT 1`,
    );
  }
}
