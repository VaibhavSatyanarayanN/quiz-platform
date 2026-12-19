import { MigrationInterface, QueryRunner } from 'typeorm';

export class Phase6RichQuestionsFlashcardsAccommodations1797604000000
  implements MigrationInterface
{
  name = 'Phase6RichQuestionsFlashcardsAccommodations1797604000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Extend question_type enum with rich question formats (idempotent)
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'questions_question_type_enum') THEN
          ALTER TYPE "public"."questions_question_type_enum" ADD VALUE IF NOT EXISTS 'fill_in_blank';
          ALTER TYPE "public"."questions_question_type_enum" ADD VALUE IF NOT EXISTS 'ordering';
          ALTER TYPE "public"."questions_question_type_enum" ADD VALUE IF NOT EXISTS 'matching';
          ALTER TYPE "public"."questions_question_type_enum" ADD VALUE IF NOT EXISTS 'open_ended';
        END IF;
      END $$;
    `);

    // 2. Reading passages linked to quiz versions
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "passages" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "quiz_version_id" uuid NOT NULL,
        "title" character varying(200) NOT NULL,
        "content" text NOT NULL,
        "order" integer NOT NULL DEFAULT 1,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_passages_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_passages_quiz_version" FOREIGN KEY ("quiz_version_id") REFERENCES "quiz_versions"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_passages_quiz_version" ON "passages" ("quiz_version_id", "order")`,
    );

    // 3. Rich question config & optional passage link on questions
    await queryRunner.query(
      `ALTER TABLE "questions" ADD COLUMN IF NOT EXISTS "question_config" jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "questions" ADD COLUMN IF NOT EXISTS "passage_id" uuid`,
    );
    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.table_constraints
          WHERE constraint_name = 'FK_questions_passage_id'
        ) THEN
          ALTER TABLE "questions"
          ADD CONSTRAINT "FK_questions_passage_id"
          FOREIGN KEY ("passage_id") REFERENCES "passages"("id")
          ON DELETE SET NULL ON UPDATE NO ACTION;
        END IF;
      END $$;
    `);

    // 4. Structured non-choice response payload on answers
    await queryRunner.query(
      `ALTER TABLE "answers" ADD COLUMN IF NOT EXISTS "response_payload" jsonb`,
    );

    // 5. Discreet student accommodations JSONB on users
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "accommodations" jsonb`,
    );

    // 6. AI Flashcard Study Studio tables
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "flashcard_decks" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "organization_id" uuid,
        "creator_id" uuid NOT NULL,
        "title" character varying(200) NOT NULL,
        "description" text,
        "topic" character varying(200),
        "language" character varying(30) NOT NULL DEFAULT 'en',
        "is_published" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_flashcard_decks_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_flashcard_decks_org" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "FK_flashcard_decks_creator" FOREIGN KEY ("creator_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_flashcard_decks_org" ON "flashcard_decks" ("organization_id", "created_at")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "flashcards" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "deck_id" uuid NOT NULL,
        "front" text NOT NULL,
        "back" text NOT NULL,
        "hint" text,
        "order" integer NOT NULL DEFAULT 1,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_flashcards_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_flashcards_deck" FOREIGN KEY ("deck_id") REFERENCES "flashcard_decks"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_flashcards_deck_order" ON "flashcards" ("deck_id", "order")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "flashcard_progress" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "deck_id" uuid NOT NULL,
        "card_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "mastery" character varying(20) NOT NULL DEFAULT 'learning',
        "review_count" integer NOT NULL DEFAULT 0,
        "last_reviewed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_flashcard_progress_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_flashcard_progress_user_card" UNIQUE ("user_id", "card_id"),
        CONSTRAINT "FK_flashcard_progress_deck" FOREIGN KEY ("deck_id") REFERENCES "flashcard_decks"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_flashcard_progress_card" FOREIGN KEY ("card_id") REFERENCES "flashcards"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_flashcard_progress_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "flashcard_progress"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_flashcards_deck_order"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "flashcards"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_flashcard_decks_org"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "flashcard_decks"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "accommodations"`);
    await queryRunner.query(`ALTER TABLE "answers" DROP COLUMN IF EXISTS "response_payload"`);
    await queryRunner.query(`ALTER TABLE "questions" DROP CONSTRAINT IF EXISTS "FK_questions_passage_id"`);
    await queryRunner.query(`ALTER TABLE "questions" DROP COLUMN IF EXISTS "passage_id"`);
    await queryRunner.query(`ALTER TABLE "questions" DROP COLUMN IF EXISTS "question_config"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_passages_quiz_version"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "passages"`);
  }
}
