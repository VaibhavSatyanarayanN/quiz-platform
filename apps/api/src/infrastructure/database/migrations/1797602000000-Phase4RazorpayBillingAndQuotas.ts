import { MigrationInterface, QueryRunner } from 'typeorm';

export class Phase4RazorpayBillingAndQuotas1797602000000
  implements MigrationInterface
{
  name = 'Phase4RazorpayBillingAndQuotas1797602000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Subscription plans catalog
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "subscription_plans" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "code" character varying(40) NOT NULL,
        "name" character varying(100) NOT NULL,
        "description" text,
        "price_inr_paise" integer NOT NULL DEFAULT 0,
        "billing_interval" character varying(20) NOT NULL DEFAULT 'monthly',
        "razorpay_plan_id" character varying(100),
        "max_students" integer NOT NULL DEFAULT 30,
        "max_teachers" integer NOT NULL DEFAULT 2,
        "monthly_ai_generations" integer NOT NULL DEFAULT 10,
        "features" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "is_active" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_subscription_plans_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_subscription_plans_code" UNIQUE ("code")
      )
    `);

    // 2. Organization active subscriptions
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "organization_subscriptions" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "organization_id" uuid NOT NULL,
        "plan_id" uuid NOT NULL,
        "razorpay_customer_id" character varying(100),
        "razorpay_subscription_id" character varying(100),
        "status" character varying(24) NOT NULL DEFAULT 'trialing',
        "trial_ends_at" TIMESTAMP WITH TIME ZONE,
        "current_period_start" TIMESTAMP WITH TIME ZONE,
        "current_period_end" TIMESTAMP WITH TIME ZONE,
        "cancel_at_period_end" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_organization_subscriptions_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_organization_subscriptions_org" UNIQUE ("organization_id"),
        CONSTRAINT "UQ_organization_subscriptions_rzp_sub" UNIQUE ("razorpay_subscription_id"),
        CONSTRAINT "FK_organization_subscriptions_org" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_organization_subscriptions_plan" FOREIGN KEY ("plan_id") REFERENCES "subscription_plans"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      )
    `);

    // 3. Monthly usage metering per organization
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "organization_usage_monthly" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "organization_id" uuid NOT NULL,
        "period_ym" character varying(7) NOT NULL,
        "ai_generations_used" integer NOT NULL DEFAULT 0,
        "whatsapp_messages_sent" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_organization_usage_monthly_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_organization_usage_org_period" UNIQUE ("organization_id", "period_ym"),
        CONSTRAINT "FK_organization_usage_monthly_org" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    // 4. Razorpay webhook & billing audit idempotency log
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "billing_events" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "event_id" character varying(120) NOT NULL,
        "event_type" character varying(80) NOT NULL,
        "organization_id" uuid,
        "razorpay_subscription_id" character varying(100),
        "payload" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "processed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_billing_events_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_billing_events_event_id" UNIQUE ("event_id"),
        CONSTRAINT "FK_billing_events_org" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_billing_events_org_processed" ON "billing_events" ("organization_id", "processed_at")`,
    );

    // 5. Seed default Indian SaaS plans idempotently
    await queryRunner.query(`
      INSERT INTO "subscription_plans" (
        "code", "name", "description", "price_inr_paise", "billing_interval",
        "max_students", "max_teachers", "monthly_ai_generations", "features", "sort_order"
      ) VALUES
        (
          'free_trial',
          'Free Trial',
          '14-day pilot for coaching batches and individual educators.',
          0,
          'monthly',
          30,
          2,
          10,
          '{"negativeMarking":true,"hindiRegionalAi":true,"bulkCsvImport":true,"whatsappLinks":true,"strictProctoring":false,"liveSessions":true}'::jsonb,
          0
        ),
        (
          'starter',
          'Starter',
          'Built for growing tuition centers and single-branch coaching institutes.',
          149900,
          'monthly',
          150,
          5,
          50,
          '{"negativeMarking":true,"hindiRegionalAi":true,"bulkCsvImport":true,"whatsappLinks":true,"strictProctoring":true,"liveSessions":true}'::jsonb,
          1
        ),
        (
          'institute',
          'Institute',
          'Full exam engine for JEE, NEET, SSC, and multi-batch academies.',
          399900,
          'monthly',
          600,
          20,
          200,
          '{"negativeMarking":true,"hindiRegionalAi":true,"bulkCsvImport":true,"whatsappLinks":true,"strictProctoring":true,"liveSessions":true,"prioritySupport":true}'::jsonb,
          2
        ),
        (
          'pro',
          'Pro Academy',
          'High-volume capacity for schools, test-series brands, and multi-branch institutes.',
          799900,
          'monthly',
          2000,
          60,
          600,
          '{"negativeMarking":true,"hindiRegionalAi":true,"bulkCsvImport":true,"whatsappLinks":true,"strictProctoring":true,"liveSessions":true,"prioritySupport":true,"customBranding":true}'::jsonb,
          3
        )
      ON CONFLICT ("code") DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_billing_events_org_processed"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "billing_events"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "organization_usage_monthly"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "organization_subscriptions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "subscription_plans"`);
  }
}
