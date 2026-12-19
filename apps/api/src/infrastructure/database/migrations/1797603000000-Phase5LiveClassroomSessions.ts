import { MigrationInterface, QueryRunner } from 'typeorm';

export class Phase5LiveClassroomSessions1797603000000
  implements MigrationInterface
{
  name = 'Phase5LiveClassroomSessions1797603000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "live_sessions" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "pin_code" character varying(6) NOT NULL,
        "quiz_id" uuid NOT NULL,
        "quiz_version_id" uuid NOT NULL,
        "organization_id" uuid,
        "host_user_id" uuid NOT NULL,
        "mode" character varying(24) NOT NULL DEFAULT 'teacher_paced',
        "status" character varying(20) NOT NULL DEFAULT 'lobby',
        "current_question_index" integer NOT NULL DEFAULT -1,
        "question_started_at" TIMESTAMP WITH TIME ZONE,
        "question_revealed" boolean NOT NULL DEFAULT false,
        "settings" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "started_at" TIMESTAMP WITH TIME ZONE,
        "ended_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_live_sessions_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_live_sessions_quiz" FOREIGN KEY ("quiz_id") REFERENCES "quizzes"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_live_sessions_version" FOREIGN KEY ("quiz_version_id") REFERENCES "quiz_versions"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_live_sessions_org" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "FK_live_sessions_host" FOREIGN KEY ("host_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_live_sessions_active_pin" ON "live_sessions" ("pin_code") WHERE "status" IN ('lobby', 'active')`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_live_sessions_host_created" ON "live_sessions" ("host_user_id", "created_at")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "live_participants" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "session_id" uuid NOT NULL,
        "user_id" uuid,
        "display_name" character varying(80) NOT NULL,
        "participant_token" character varying(64) NOT NULL,
        "score" integer NOT NULL DEFAULT 0,
        "correct_count" integer NOT NULL DEFAULT 0,
        "wrong_count" integer NOT NULL DEFAULT 0,
        "streak" integer NOT NULL DEFAULT 0,
        "best_streak" integer NOT NULL DEFAULT 0,
        "current_question_index" integer NOT NULL DEFAULT 0,
        "is_connected" boolean NOT NULL DEFAULT true,
        "joined_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_live_participants_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_live_participants_session_token" UNIQUE ("session_id", "participant_token"),
        CONSTRAINT "FK_live_participants_session" FOREIGN KEY ("session_id") REFERENCES "live_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_live_participants_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_live_participants_session_score" ON "live_participants" ("session_id", "score")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "live_responses" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "session_id" uuid NOT NULL,
        "participant_id" uuid NOT NULL,
        "question_id" uuid NOT NULL,
        "selected_option_ids" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "is_correct" boolean NOT NULL DEFAULT false,
        "points_awarded" integer NOT NULL DEFAULT 0,
        "response_time_ms" integer NOT NULL DEFAULT 0,
        "answered_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_live_responses_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_live_responses_session_participant_question" UNIQUE ("session_id", "participant_id", "question_id"),
        CONSTRAINT "FK_live_responses_session" FOREIGN KEY ("session_id") REFERENCES "live_sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_live_responses_participant" FOREIGN KEY ("participant_id") REFERENCES "live_participants"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_live_responses_question" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_live_responses_session_question" ON "live_responses" ("session_id", "question_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_live_responses_session_question"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "live_responses"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_live_participants_session_score"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "live_participants"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_live_sessions_host_created"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_live_sessions_active_pin"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "live_sessions"`);
  }
}
