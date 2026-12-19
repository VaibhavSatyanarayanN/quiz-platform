import { MigrationInterface, QueryRunner } from 'typeorm';

export class Phase3BulkOnboardingAndWhatsApp1797601000000
  implements MigrationInterface
{
  name = 'Phase3BulkOnboardingAndWhatsApp1797601000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Student & parent contact phone columns on users
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone" character varying(20)`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "parent_phone" character varying(20)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_users_phone" ON "users" ("phone")`,
    );

    // 2. Roll number on organization_members
    await queryRunner.query(
      `ALTER TABLE "organization_members" ADD COLUMN IF NOT EXISTS "roll_number" character varying(50)`,
    );

    // 3. Shareable invite link code & toggle on classrooms
    await queryRunner.query(
      `ALTER TABLE "classrooms" ADD COLUMN IF NOT EXISTS "invite_code" character varying(12)`,
    );
    await queryRunner.query(
      `ALTER TABLE "classrooms" ADD COLUMN IF NOT EXISTS "invite_enabled" boolean NOT NULL DEFAULT true`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_classrooms_invite_code" ON "classrooms" ("invite_code") WHERE "invite_code" IS NOT NULL`,
    );

    // 4. WhatsApp / outbound notification audit log (Tier-2 automated delivery ready)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "notification_logs" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "organization_id" uuid,
        "attempt_id" uuid,
        "recipient_phone" character varying(20) NOT NULL,
        "channel" character varying(20) NOT NULL DEFAULT 'whatsapp',
        "provider" character varying(40) NOT NULL DEFAULT 'manual_wame',
        "status" character varying(20) NOT NULL DEFAULT 'pending',
        "payload" jsonb,
        "error_message" text,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_notification_logs_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_notification_logs_organization_id" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_notification_logs_attempt_id" FOREIGN KEY ("attempt_id") REFERENCES "quiz_attempts"("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_notification_logs_org_created" ON "notification_logs" ("organization_id", "created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_notification_logs_attempt" ON "notification_logs" ("attempt_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_notification_logs_attempt"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_notification_logs_org_created"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "notification_logs"`);

    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_classrooms_invite_code"`,
    );
    await queryRunner.query(
      `ALTER TABLE "classrooms" DROP COLUMN IF EXISTS "invite_enabled"`,
    );
    await queryRunner.query(
      `ALTER TABLE "classrooms" DROP COLUMN IF EXISTS "invite_code"`,
    );

    await queryRunner.query(
      `ALTER TABLE "organization_members" DROP COLUMN IF EXISTS "roll_number"`,
    );

    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_users_phone"`);
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN IF EXISTS "parent_phone"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN IF EXISTS "phone"`,
    );
  }
}
