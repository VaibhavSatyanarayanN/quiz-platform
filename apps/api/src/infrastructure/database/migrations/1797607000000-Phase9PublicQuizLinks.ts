import { MigrationInterface, QueryRunner } from 'typeorm';

export class Phase9PublicQuizLinks1797607000000 implements MigrationInterface {
  name = 'Phase9PublicQuizLinks1797607000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "quizzes"
      ADD COLUMN IF NOT EXISTS "public_share_code" character varying(32)
    `);

    await queryRunner.query(`
      ALTER TABLE "quizzes"
      ADD COLUMN IF NOT EXISTS "is_public_link_enabled" boolean NOT NULL DEFAULT true
    `);

    await queryRunner.query(`
      UPDATE "quizzes"
      SET "public_share_code" = substr(md5("id"::text || random()::text), 1, 10)
      WHERE "public_share_code" IS NULL
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_quizzes_public_share_code"
      ON "quizzes" ("public_share_code")
      WHERE "public_share_code" IS NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "public"."UQ_quizzes_public_share_code"
    `);
    await queryRunner.query(`
      ALTER TABLE "quizzes" DROP COLUMN IF EXISTS "is_public_link_enabled"
    `);
    await queryRunner.query(`
      ALTER TABLE "quizzes" DROP COLUMN IF EXISTS "public_share_code"
    `);
  }
}
