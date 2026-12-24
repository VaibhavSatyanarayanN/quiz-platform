import { MigrationInterface, QueryRunner } from 'typeorm';

export class Phase7CodingAndCodeSnippetQuestions1797605000000
  implements MigrationInterface
{
  name = 'Phase7CodingAndCodeSnippetQuestions1797605000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'questions_question_type_enum') THEN
          ALTER TYPE "public"."questions_question_type_enum" ADD VALUE IF NOT EXISTS 'code_snippet';
          ALTER TYPE "public"."questions_question_type_enum" ADD VALUE IF NOT EXISTS 'coding';
        END IF;
      END $$;
    `);
  }

  public async down(): Promise<void> {
    // PostgreSQL does not support dropping enum values safely in place.
  }
}
