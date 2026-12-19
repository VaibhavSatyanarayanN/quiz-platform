import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { BillingService, type RazorpayWebhookPayload } from './billing.service.js';
import {
  AdminOverridePlanDto,
  PurchaseTopUpDto,
  SubscribeOrganizationDto,
  VerifySubscriptionCheckoutDto,
  VerifyTopUpOrderDto,
} from './dto/billing.dto.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import { UserRole } from '../users/enums/user-role.enum.js';

@Controller()
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Public()
  @Get('billing/plans')
  getPlans() {
    return this.billingService.getPlans();
  }

  @Public()
  @Post('billing/webhooks/razorpay')
  handleRazorpayWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-razorpay-signature') signature: string | undefined,
    @Headers('x-razorpay-event-id') eventId: string | undefined,
    @Body() payload: RazorpayWebhookPayload,
  ) {
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(payload ?? {}), 'utf8');
    return this.billingService.handleRazorpayWebhook(rawBody, signature, eventId, payload);
  }

  @Get('organizations/:organizationId/billing')
  getOrganizationBilling(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.billingService.getOrganizationBillingSummary(organizationId, user);
  }

  @Post('organizations/:organizationId/billing/subscribe')
  subscribeOrganization(
    @Param('organizationId') organizationId: string,
    @Body() dto: SubscribeOrganizationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.billingService.createSubscriptionCheckout(organizationId, dto, user);
  }

  @Post('organizations/:organizationId/billing/verify')
  verifyCheckout(
    @Param('organizationId') organizationId: string,
    @Body() dto: VerifySubscriptionCheckoutDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.billingService.verifyCheckoutPayment(organizationId, dto, user);
  }

  @Post('organizations/:organizationId/billing/top-up')
  createTopUpOrder(
    @Param('organizationId') organizationId: string,
    @Body() dto: PurchaseTopUpDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.billingService.createTopUpOrder(organizationId, dto, user);
  }

  @Post('organizations/:organizationId/billing/top-up/verify')
  verifyTopUpOrder(
    @Param('organizationId') organizationId: string,
    @Body() dto: VerifyTopUpOrderDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.billingService.verifyTopUpOrder(organizationId, dto, user);
  }

  @Post('organizations/:organizationId/billing/cancel')
  cancelSubscription(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.billingService.cancelSubscription(organizationId, user);
  }

  @Roles(UserRole.ADMIN)
  @Patch('admin/organizations/:organizationId/plan')
  adminOverridePlan(
    @Param('organizationId') organizationId: string,
    @Body() dto: AdminOverridePlanDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.billingService.adminOverrideOrganizationPlan(organizationId, dto, user);
  }
}
