import { MigrationInterface, QueryRunner } from 'typeorm';

export class Phase4bAiCreditTopUpsAndCustomLimits1797602500000
  implements MigrationInterface
{
  name = 'Phase4bAiCreditTopUpsAndCustomLimits1797602500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "organization_subscriptions" ADD COLUMN IF NOT EXISTS "bonus_ai_credits" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "organization_subscriptions" ADD COLUMN IF NOT EXISTS "custom_monthly_ai_generations" integer`,
    );
    await queryRunner.query(
      `ALTER TABLE "organization_subscriptions" ADD COLUMN IF NOT EXISTS "custom_max_students" integer`,
    );
    await queryRunner.query(
      `ALTER TABLE "organization_subscriptions" ADD COLUMN IF NOT EXISTS "custom_max_teachers" integer`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "organization_subscriptions" DROP COLUMN IF EXISTS "custom_max_teachers"`,
    );
    await queryRunner.query(
      `ALTER TABLE "organization_subscriptions" DROP COLUMN IF EXISTS "custom_max_students"`,
    );
    await queryRunner.query(
      `ALTER TABLE "organization_subscriptions" DROP COLUMN IF EXISTS "custom_monthly_ai_generations"`,
    );
    await queryRunner.query(
      `ALTER TABLE "organization_subscriptions" DROP COLUMN IF EXISTS "bonus_ai_credits"`,
    );
  }
}
