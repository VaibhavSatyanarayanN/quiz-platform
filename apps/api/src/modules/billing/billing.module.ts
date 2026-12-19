import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubscriptionPlan } from './entities/subscription-plan.entity.js';
import { OrganizationSubscription } from './entities/organization-subscription.entity.js';
import { OrganizationUsageMonthly } from './entities/organization-usage-monthly.entity.js';
import { BillingEvent } from './entities/billing-event.entity.js';
import { BillingService } from './billing.service.js';
import { BillingController } from './billing.controller.js';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([
      SubscriptionPlan,
      OrganizationSubscription,
      OrganizationUsageMonthly,
      BillingEvent,
    ]),
  ],
  controllers: [BillingController],
  providers: [BillingService],
  exports: [BillingService, TypeOrmModule],
})
export class BillingModule {}
