import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { SubscriptionPlan } from './entities/subscription-plan.entity.js';
import {
  OrganizationSubscription,
  type SubscriptionStatus,
} from './entities/organization-subscription.entity.js';
import { OrganizationUsageMonthly } from './entities/organization-usage-monthly.entity.js';
import { BillingEvent } from './entities/billing-event.entity.js';
import { Organization } from '../organizations/entities/organization.entity.js';
import { OrganizationMember } from '../organizations/entities/organization-member.entity.js';
import { OrganizationRole } from '../organizations/enums/organization-role.enum.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import {
  AdminOverridePlanDto,
  PurchaseTopUpDto,
  SubscribeOrganizationDto,
  VerifySubscriptionCheckoutDto,
  VerifyTopUpOrderDto,
} from './dto/billing.dto.js';
import {
  AI_CREDIT_TOPUP_PACKS,
  DEFAULT_SUBSCRIPTION_PLANS,
  getCurrentPeriodYm,
  verifyRazorpayOrderSignature,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from './utils/razorpay-signature.util.js';

export interface RazorpayWebhookPayload {
  event?: string;
  account_id?: string;
  created_at?: number;
  payload?: {
    subscription?: {
      entity?: {
        id?: string;
        plan_id?: string;
        customer_id?: string;
        status?: string;
        current_start?: number;
        current_end?: number;
        notes?: Record<string, string>;
      };
    };
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
        notes?: Record<string, string>;
      };
    };
  };
}

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    @InjectRepository(SubscriptionPlan)
    private readonly planRepository: Repository<SubscriptionPlan>,

    @InjectRepository(OrganizationSubscription)
    private readonly subscriptionRepository: Repository<OrganizationSubscription>,

    @InjectRepository(OrganizationUsageMonthly)
    private readonly usageRepository: Repository<OrganizationUsageMonthly>,

    @InjectRepository(BillingEvent)
    private readonly billingEventRepository: Repository<BillingEvent>,

    private readonly dataSource: DataSource,

    @Optional()
    private readonly configService?: ConfigService,
  ) {}

  private isRazorpayConfigured(): boolean {
    const keyId = this.configService?.get<string>('RAZORPAY_KEY_ID');
    const keySecret = this.configService?.get<string>('RAZORPAY_KEY_SECRET');
    return Boolean(keyId && keySecret);
  }

  private isSandboxBillingAllowed(): boolean {
    const nodeEnv =
      this.configService?.get<string>('NODE_ENV') ??
      process.env.NODE_ENV ??
      'development';
    if (nodeEnv !== 'production') {
      return true;
    }
    const rawFlag = this.configService?.get<boolean | string>(
      'ALLOW_SANDBOX_BILLING',
    );
    return rawFlag === true || rawFlag === 'true' || rawFlag === '1';
  }

  private resolveRazorpayPlanId(plan: SubscriptionPlan): string | null {
    if (plan.razorpayPlanId) return plan.razorpayPlanId;
    const envMap: Record<string, string> = {
      starter: 'RAZORPAY_PLAN_STARTER_ID',
      institute: 'RAZORPAY_PLAN_INSTITUTE_ID',
      pro: 'RAZORPAY_PLAN_PRO_ID',
    };
    const envKey = envMap[plan.code];
    if (!envKey) return null;
    return this.configService?.get<string>(envKey) ?? null;
  }

  private resolveEffectiveLimits(subscription: OrganizationSubscription) {
    const plan = subscription.plan;
    const maxStudents = subscription.customMaxStudents ?? plan.maxStudents;
    const maxTeachers = subscription.customMaxTeachers ?? plan.maxTeachers;
    const monthlyAiGenerations =
      subscription.customMonthlyAiGenerations ?? plan.monthlyAiGenerations;
    const hasCustomLimits = Boolean(
      plan.code === 'custom' ||
      (subscription.customMaxStudents !== null && subscription.customMaxStudents !== undefined) ||
      (subscription.customMaxTeachers !== null && subscription.customMaxTeachers !== undefined) ||
      (subscription.customMonthlyAiGenerations !== null &&
        subscription.customMonthlyAiGenerations !== undefined),
    );

    return {
      maxStudents,
      maxTeachers,
      monthlyAiGenerations,
      hasCustomLimits,
    };
  }

  async ensureDefaultPlansSeeded(): Promise<SubscriptionPlan[]> {
    const existing = await this.planRepository.find({
      order: { sortOrder: 'ASC' },
    });

    const existingCodes = new Set(existing.map((p) => p.code));
    const missing = DEFAULT_SUBSCRIPTION_PLANS.filter((seed) => !existingCodes.has(seed.code));
    if (missing.length === 0) {
      return existing;
    }

    const result = [...existing];
    for (const seed of missing) {
      const entity = this.planRepository.create({
        ...seed,
        isActive: true,
      });
      result.push(await this.planRepository.save(entity));
    }
    return result.sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async getPlans(): Promise<SubscriptionPlan[]> {
    const plans = await this.ensureDefaultPlansSeeded();
    return plans.filter((p) => p.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async ensureOrganizationSubscription(
    organizationId: string,
  ): Promise<OrganizationSubscription> {
    const existing = await this.subscriptionRepository.findOne({
      where: { organizationId },
      relations: { plan: true },
    });
    if (existing && existing.plan) {
      return existing;
    }

    const plans = await this.ensureDefaultPlansSeeded();
    const trialPlan =
      plans.find((p) => p.code === 'free_trial') ?? plans[0];

    if (!trialPlan) {
      throw new NotFoundException('Default subscription plan is not configured');
    }

    const now = new Date();
    const trialEnd = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

    const sub = this.subscriptionRepository.create({
      organizationId,
      planId: trialPlan.id,
      status: 'trialing',
      trialEndsAt: trialEnd,
      currentPeriodStart: now,
      currentPeriodEnd: trialEnd,
      cancelAtPeriodEnd: false,
      bonusAiCredits: 0,
      customMonthlyAiGenerations: null,
      customMaxStudents: null,
      customMaxTeachers: null,
    });

    const saved = await this.subscriptionRepository.save(sub);
    saved.plan = trialPlan;
    return saved;
  }

  private async assertOrgAccess(
    organizationId: string,
    user: AuthenticatedUser,
    requireAdmin: boolean,
  ): Promise<Organization> {
    const org = await this.dataSource
      .getRepository(Organization)
      .findOne({ where: { id: organizationId } });

    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    const isPlatformAdmin =
      user.platformRole === 'platform_admin' || user.role === UserRole.ADMIN;
    if (isPlatformAdmin) {
      return org;
    }

    const membership = await this.dataSource
      .getRepository(OrganizationMember)
      .findOne({
        where: { organizationId, userId: user.userId, isActive: true },
      });

    if (!membership) {
      throw new ForbiddenException('You do not belong to this organization');
    }

    if (requireAdmin && membership.role !== OrganizationRole.ADMIN) {
      throw new ForbiddenException(
        'Only organization administrators can manage billing and subscriptions',
      );
    }

    return org;
  }

  private async getSeatCounts(
    organizationId: string,
  ): Promise<{ studentsUsed: number; teachersUsed: number }> {
    const members = await this.dataSource
      .getRepository(OrganizationMember)
      .find({
        where: { organizationId, isActive: true },
      });

    let studentsUsed = 0;
    let teachersUsed = 0;
    for (const m of members) {
      if (m.role === OrganizationRole.STUDENT) {
        studentsUsed++;
      } else {
        teachersUsed++;
      }
    }
    return { studentsUsed, teachersUsed };
  }

  async getOrganizationBillingSummary(
    organizationId: string,
    user: AuthenticatedUser,
  ) {
    const org = await this.assertOrgAccess(organizationId, user, false);
    const subscription = await this.ensureOrganizationSubscription(organizationId);
    const plans = await this.getPlans();
    const periodYm = getCurrentPeriodYm();

    const usageRow = await this.usageRepository.findOne({
      where: { organizationId, periodYm },
    });

    const { studentsUsed, teachersUsed } = await this.getSeatCounts(organizationId);

    const recentEvents = await this.billingEventRepository.find({
      where: { organizationId },
      order: { processedAt: 'DESC' },
      take: 15,
    });

    const plan = subscription.plan;
    const limits = this.resolveEffectiveLimits(subscription);
    const bonusAiCredits = Math.max(0, Number(subscription.bonusAiCredits ?? 0));
    const isTrialExpired =
      subscription.status === 'trialing' &&
      subscription.trialEndsAt !== null &&
      new Date() > new Date(subscription.trialEndsAt);

    return {
      organizationId: org.id,
      organizationName: org.name,
      paymentMode: this.isRazorpayConfigured() ? 'razorpay' : 'sandbox',
      subscription: {
        id: subscription.id,
        status: subscription.status,
        isTrialExpired,
        trialEndsAt: subscription.trialEndsAt,
        currentPeriodStart: subscription.currentPeriodStart,
        currentPeriodEnd: subscription.currentPeriodEnd,
        cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
        razorpaySubscriptionId: subscription.razorpaySubscriptionId,
        bonusAiCredits,
        hasCustomLimits: limits.hasCustomLimits,
        customLimits: {
          monthlyAiGenerations: subscription.customMonthlyAiGenerations ?? null,
          maxStudents: subscription.customMaxStudents ?? null,
          maxTeachers: subscription.customMaxTeachers ?? null,
        },
      },
      plan: {
        id: plan.id,
        code: plan.code,
        name: plan.name,
        description: plan.description,
        priceInrPaise: plan.priceInrPaise,
        billingInterval: plan.billingInterval,
        maxStudents: limits.maxStudents,
        maxTeachers: limits.maxTeachers,
        monthlyAiGenerations: limits.monthlyAiGenerations,
        features: plan.features ?? {},
      },
      usage: {
        periodYm,
        studentsUsed,
        maxStudents: limits.maxStudents,
        teachersUsed,
        maxTeachers: limits.maxTeachers,
        aiGenerationsUsed: usageRow?.aiGenerationsUsed ?? 0,
        monthlyAiGenerations: limits.monthlyAiGenerations,
        bonusAiCredits,
        whatsappMessagesSent: usageRow?.whatsappMessagesSent ?? 0,
      },
      availablePlans: plans
        .filter((p) => p.code !== 'custom')
        .map((p) => ({
          id: p.id,
          code: p.code,
          name: p.name,
          description: p.description,
          priceInrPaise: p.priceInrPaise,
          billingInterval: p.billingInterval,
          maxStudents: p.maxStudents,
          maxTeachers: p.maxTeachers,
          monthlyAiGenerations: p.monthlyAiGenerations,
          features: p.features ?? {},
        })),
      topUpPacks: AI_CREDIT_TOPUP_PACKS,
      recentEvents: recentEvents.map((e) => ({
        id: e.id,
        eventId: e.eventId,
        eventType: e.eventType,
        processedAt: e.processedAt,
      })),
    };
  }

  async createSubscriptionCheckout(
    organizationId: string,
    dto: SubscribeOrganizationDto,
    user: AuthenticatedUser,
  ) {
    const org = await this.assertOrgAccess(organizationId, user, true);
    const plans = await this.getPlans();
    const targetPlan = plans.find((p) => p.code === dto.planCode);

    if (!targetPlan) {
      throw new NotFoundException(`Subscription plan "${dto.planCode}" not found`);
    }

    if (targetPlan.code === 'custom') {
      throw new BadRequestException(
        'Custom / Enterprise plans are provisioned directly by the Inquizia AI admin team.',
      );
    }

    if (targetPlan.priceInrPaise <= 0) {
      throw new BadRequestException('Cannot initiate Razorpay checkout for a free trial plan');
    }

    const subscription = await this.ensureOrganizationSubscription(organizationId);
    const razorpayConfigured = this.isRazorpayConfigured();
    const razorpayPlanId = this.resolveRazorpayPlanId(targetPlan);

    if (razorpayConfigured && razorpayPlanId) {
      const keyId = this.configService!.get<string>('RAZORPAY_KEY_ID')!;
      const keySecret = this.configService!.get<string>('RAZORPAY_KEY_SECRET')!;
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

      const response = await fetch('https://api.razorpay.com/v1/subscriptions', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          plan_id: razorpayPlanId,
          total_count: dto.totalCount ?? 12,
          customer_notify: 1,
          notes: {
            organization_id: org.id,
            organization_name: org.name,
            plan_code: targetPlan.code,
          },
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        this.logger.error(`Razorpay create subscription error (${response.status}): ${body}`);
        throw new BadRequestException(
          'Unable to create Razorpay subscription. Verify Razorpay plan configuration.',
        );
      }

      const data = (await response.json()) as { id: string; short_url?: string };
      subscription.razorpaySubscriptionId = data.id;
      await this.subscriptionRepository.save(subscription);

      return {
        mode: 'razorpay' as const,
        keyId,
        subscriptionId: data.id,
        shortUrl: data.short_url ?? null,
        planCode: targetPlan.code,
        planName: targetPlan.name,
        amountInrPaise: targetPlan.priceInrPaise,
        currency: 'INR',
        organizationName: org.name,
        prefillEmail: null,
      };
    }

    // Clean sandbox mode when Razorpay keys or plan IDs are not configured yet (dev/staging only)
    if (!this.isSandboxBillingAllowed()) {
      throw new ServiceUnavailableException(
        'Live Razorpay billing is not configured on this server. Please configure RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and plan IDs or contact support.',
      );
    }

    const sandboxSubId = `sub_sandbox_${randomBytes(6).toString('hex')}`;
    subscription.razorpaySubscriptionId = sandboxSubId;
    await this.subscriptionRepository.save(subscription);

    return {
      mode: 'sandbox' as const,
      keyId: null,
      subscriptionId: sandboxSubId,
      shortUrl: null,
      planCode: targetPlan.code,
      planName: targetPlan.name,
      amountInrPaise: targetPlan.priceInrPaise,
      currency: 'INR',
      organizationName: org.name,
      prefillEmail: null,
      message:
        'Razorpay live keys are not configured yet. You can complete a sandbox test activation now or add RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and plan IDs in .env for live INR billing.',
    };
  }

  async verifyCheckoutPayment(
    organizationId: string,
    dto: VerifySubscriptionCheckoutDto,
    user: AuthenticatedUser,
  ) {
    await this.assertOrgAccess(organizationId, user, true);
    const plans = await this.getPlans();
    const targetPlan = plans.find((p) => p.code === dto.planCode);
    if (!targetPlan) {
      throw new NotFoundException(`Subscription plan "${dto.planCode}" not found`);
    }
    if (targetPlan.code === 'custom') {
      throw new BadRequestException(
        'Custom / Enterprise plans cannot be activated via self-serve checkout.',
      );
    }

    const subscription = await this.ensureOrganizationSubscription(organizationId);
    const razorpayConfigured = this.isRazorpayConfigured();

    if (razorpayConfigured && dto.mode !== 'sandbox') {
      const keySecret = this.configService!.get<string>('RAZORPAY_KEY_SECRET')!;
      if (!dto.razorpayPaymentId || !dto.razorpaySignature) {
        throw new BadRequestException('Razorpay payment ID and signature are required');
      }
      const valid = verifyRazorpayPaymentSignature(
        dto.razorpayPaymentId,
        dto.razorpaySubscriptionId,
        dto.razorpaySignature,
        keySecret,
      );
      if (!valid) {
        throw new UnauthorizedException('Invalid Razorpay payment signature');
      }
    } else if (razorpayConfigured && dto.mode === 'sandbox') {
      throw new ForbiddenException('Sandbox checkout bypass is disabled when Razorpay is configured');
    } else if (!this.isSandboxBillingAllowed()) {
      throw new ForbiddenException('Sandbox checkout activation is disabled in production');
    }

    const now = new Date();
    const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    subscription.planId = targetPlan.id;
    subscription.plan = targetPlan;
    subscription.status = 'active';
    subscription.razorpaySubscriptionId = dto.razorpaySubscriptionId;
    subscription.currentPeriodStart = now;
    subscription.currentPeriodEnd = periodEnd;
    subscription.cancelAtPeriodEnd = false;
    await this.subscriptionRepository.save(subscription);

    const eventId = `checkout_${dto.razorpayPaymentId || dto.razorpaySubscriptionId}`;
    const existingEvent = await this.billingEventRepository.findOne({ where: { eventId } });
    if (!existingEvent) {
      await this.billingEventRepository.save(
        this.billingEventRepository.create({
          eventId,
          eventType: razorpayConfigured ? 'checkout.verified' : 'sandbox.activated',
          organizationId,
          razorpaySubscriptionId: dto.razorpaySubscriptionId,
          payload: {
            planCode: targetPlan.code,
            paymentId: dto.razorpayPaymentId ?? null,
            activatedBy: user.userId,
          },
        }),
      );
    }

    return {
      activated: true,
      planCode: targetPlan.code,
      planName: targetPlan.name,
      status: subscription.status,
      currentPeriodEnd: subscription.currentPeriodEnd,
    };
  }

  /**
   * Creates a one-time Razorpay Order (or Sandbox Order) to purchase rollover AI credit packs.
   */
  async createTopUpOrder(
    organizationId: string,
    dto: PurchaseTopUpDto,
    user: AuthenticatedUser,
  ) {
    const org = await this.assertOrgAccess(organizationId, user, true);
    await this.ensureOrganizationSubscription(organizationId);

    const pack = AI_CREDIT_TOPUP_PACKS.find((p) => p.code === dto.packCode);
    if (!pack) {
      throw new NotFoundException(`Top-up pack "${dto.packCode}" not found`);
    }

    if (this.isRazorpayConfigured()) {
      const keyId = this.configService!.get<string>('RAZORPAY_KEY_ID')!;
      const keySecret = this.configService!.get<string>('RAZORPAY_KEY_SECRET')!;
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

      const receipt = `topup_${org.id.slice(0, 8)}_${Date.now()}`;
      const response = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: pack.priceInrPaise,
          currency: 'INR',
          receipt,
          notes: {
            organization_id: org.id,
            organization_name: org.name,
            pack_code: pack.code,
            credits: String(pack.credits),
          },
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        this.logger.error(`Razorpay create order error (${response.status}): ${body}`);
        throw new BadRequestException('Unable to create Razorpay top-up order.');
      }

      const data = (await response.json()) as { id: string };
      return {
        mode: 'razorpay' as const,
        keyId,
        orderId: data.id,
        packCode: pack.code,
        packName: pack.name,
        credits: pack.credits,
        amountInrPaise: pack.priceInrPaise,
        currency: 'INR',
        organizationName: org.name,
      };
    }

    if (!this.isSandboxBillingAllowed()) {
      throw new ServiceUnavailableException(
        'Live Razorpay billing is not configured on this server. Please contact support to purchase AI credit top-ups.',
      );
    }

    const sandboxOrderId = `order_sandbox_${randomBytes(6).toString('hex')}`;
    return {
      mode: 'sandbox' as const,
      keyId: null,
      orderId: sandboxOrderId,
      packCode: pack.code,
      packName: pack.name,
      credits: pack.credits,
      amountInrPaise: pack.priceInrPaise,
      currency: 'INR',
      organizationName: org.name,
      message:
        'Razorpay live keys are not configured yet. Confirm below to credit sandbox AI runs immediately.',
    };
  }

  /**
   * Verifies a one-time top-up order payment and idempotently credits rollover bonusAiCredits.
   */
  async verifyTopUpOrder(
    organizationId: string,
    dto: VerifyTopUpOrderDto,
    user: AuthenticatedUser,
  ) {
    await this.assertOrgAccess(organizationId, user, true);

    const pack = AI_CREDIT_TOPUP_PACKS.find((p) => p.code === dto.packCode);
    if (!pack) {
      throw new NotFoundException(`Top-up pack "${dto.packCode}" not found`);
    }

    const razorpayConfigured = this.isRazorpayConfigured();
    if (razorpayConfigured && dto.mode !== 'sandbox') {
      const keySecret = this.configService!.get<string>('RAZORPAY_KEY_SECRET')!;
      if (!dto.razorpayPaymentId || !dto.razorpaySignature) {
        throw new BadRequestException('Razorpay payment ID and signature are required');
      }
      const valid = verifyRazorpayOrderSignature(
        dto.razorpayOrderId,
        dto.razorpayPaymentId,
        dto.razorpaySignature,
        keySecret,
      );
      if (!valid) {
        throw new UnauthorizedException('Invalid Razorpay order signature');
      }
    } else if (razorpayConfigured && dto.mode === 'sandbox') {
      throw new ForbiddenException('Sandbox top-up bypass is disabled when Razorpay is configured');
    } else if (!this.isSandboxBillingAllowed()) {
      throw new ForbiddenException('Sandbox top-up activation is disabled in production');
    }

    const eventId = `topup_${dto.razorpayPaymentId || dto.razorpayOrderId}`;
    const existingEvent = await this.billingEventRepository.findOne({ where: { eventId } });
    const subscription = await this.ensureOrganizationSubscription(organizationId);

    if (existingEvent) {
      return {
        credited: false,
        duplicate: true,
        creditsAdded: 0,
        bonusAiCredits: Number(subscription.bonusAiCredits ?? 0),
        packCode: pack.code,
        packName: pack.name,
      };
    }

    subscription.bonusAiCredits = Number(subscription.bonusAiCredits ?? 0) + pack.credits;
    await this.subscriptionRepository.save(subscription);

    await this.billingEventRepository.save(
      this.billingEventRepository.create({
        eventId,
        eventType: razorpayConfigured ? 'topup.credited' : 'topup.sandbox_credited',
        organizationId,
        razorpaySubscriptionId: subscription.razorpaySubscriptionId,
        payload: {
          packCode: pack.code,
          credits: pack.credits,
          orderId: dto.razorpayOrderId,
          paymentId: dto.razorpayPaymentId ?? null,
          purchasedBy: user.userId,
        },
      }),
    );

    return {
      credited: true,
      duplicate: false,
      creditsAdded: pack.credits,
      bonusAiCredits: subscription.bonusAiCredits,
      packCode: pack.code,
      packName: pack.name,
    };
  }

  async cancelSubscription(organizationId: string, user: AuthenticatedUser) {
    await this.assertOrgAccess(organizationId, user, true);
    const subscription = await this.ensureOrganizationSubscription(organizationId);

    if (
      this.isRazorpayConfigured() &&
      subscription.razorpaySubscriptionId &&
      !subscription.razorpaySubscriptionId.startsWith('sub_sandbox_')
    ) {
      const keyId = this.configService!.get<string>('RAZORPAY_KEY_ID')!;
      const keySecret = this.configService!.get<string>('RAZORPAY_KEY_SECRET')!;
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

      const res = await fetch(
        `https://api.razorpay.com/v1/subscriptions/${subscription.razorpaySubscriptionId}/cancel`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ cancel_at_cycle_end: 1 }),
        },
      );

      if (!res.ok) {
        const body = await res.text();
        this.logger.warn(`Razorpay cancel warning (${res.status}): ${body}`);
      }
    }

    subscription.cancelAtPeriodEnd = true;
    subscription.status = 'cancelled';
    await this.subscriptionRepository.save(subscription);

    return {
      cancelled: true,
      status: subscription.status,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
    };
  }

  async adminOverrideOrganizationPlan(
    organizationId: string,
    dto: AdminOverridePlanDto,
    user: AuthenticatedUser,
  ) {
    const isPlatformAdmin =
      user.platformRole === 'platform_admin' || user.role === UserRole.ADMIN;
    if (!isPlatformAdmin) {
      throw new ForbiddenException('Only platform administrators can override organization plans');
    }

    const org = await this.dataSource
      .getRepository(Organization)
      .findOne({ where: { id: organizationId } });
    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    const plans = await this.getPlans();
    const targetPlan = plans.find((p) => p.code === dto.planCode);
    if (!targetPlan) {
      throw new NotFoundException(`Subscription plan "${dto.planCode}" not found`);
    }

    const subscription = await this.ensureOrganizationSubscription(organizationId);
    const now = new Date();
    const durationDays =
      dto.durationDays ??
      (targetPlan.code === 'free_trial' ? 14 : targetPlan.code === 'custom' ? 365 : 30);
    const periodEnd = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
    const targetStatus: SubscriptionStatus =
      dto.status ?? (targetPlan.code === 'free_trial' ? 'trialing' : 'active');

    subscription.planId = targetPlan.id;
    subscription.plan = targetPlan;
    subscription.status = targetStatus;
    subscription.currentPeriodStart = now;
    subscription.currentPeriodEnd = periodEnd;
    if (targetStatus === 'trialing') {
      subscription.trialEndsAt = periodEnd;
    }
    subscription.cancelAtPeriodEnd = targetStatus === 'cancelled';

    if (dto.customMonthlyAiGenerations !== undefined) {
      subscription.customMonthlyAiGenerations = dto.customMonthlyAiGenerations;
    }
    if (dto.customMaxStudents !== undefined) {
      subscription.customMaxStudents = dto.customMaxStudents;
    }
    if (dto.customMaxTeachers !== undefined) {
      subscription.customMaxTeachers = dto.customMaxTeachers;
    }
    if (dto.grantBonusAiCredits && dto.grantBonusAiCredits > 0) {
      subscription.bonusAiCredits =
        Number(subscription.bonusAiCredits ?? 0) + dto.grantBonusAiCredits;
    }

    await this.subscriptionRepository.save(subscription);

    await this.billingEventRepository.save(
      this.billingEventRepository.create({
        eventId: `admin_override_${organizationId}_${Date.now()}_${randomBytes(3).toString('hex')}`,
        eventType: 'admin.plan_override',
        organizationId,
        razorpaySubscriptionId: subscription.razorpaySubscriptionId,
        payload: {
          planCode: targetPlan.code,
          status: targetStatus,
          durationDays,
          customMonthlyAiGenerations: subscription.customMonthlyAiGenerations ?? null,
          customMaxStudents: subscription.customMaxStudents ?? null,
          customMaxTeachers: subscription.customMaxTeachers ?? null,
          grantedBonusAiCredits: dto.grantBonusAiCredits ?? 0,
          reason: dto.reason ?? null,
          adminUserId: user.userId,
        },
      }),
    );

    const effective = this.resolveEffectiveLimits(subscription);

    return {
      updated: true,
      organizationId: org.id,
      organizationName: org.name,
      planCode: targetPlan.code,
      planName: targetPlan.name,
      status: subscription.status,
      currentPeriodEnd: subscription.currentPeriodEnd,
      bonusAiCredits: Number(subscription.bonusAiCredits ?? 0),
      effectiveLimits: effective,
    };
  }

  async handleRazorpayWebhook(
    rawBody: Buffer | string,
    signature: string | undefined,
    headerEventId: string | undefined,
    payload: RazorpayWebhookPayload,
  ): Promise<{ received: boolean; duplicate?: boolean; eventType?: string }> {
    const webhookSecret = this.configService?.get<string>('RAZORPAY_WEBHOOK_SECRET');
    if (!webhookSecret) {
      throw new BadRequestException('RAZORPAY_WEBHOOK_SECRET is not configured on the server');
    }

    if (!signature || !verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret)) {
      throw new UnauthorizedException('Invalid Razorpay webhook signature');
    }

    const eventType = payload?.event || 'unknown';
    const eventId =
      headerEventId?.trim() ||
      `rzp_${createHash('sha256').update(rawBody).digest('hex').slice(0, 40)}`;

    const existing = await this.billingEventRepository.findOne({
      where: { eventId },
    });
    if (existing) {
      return { received: true, duplicate: true, eventType };
    }

    // Handle one-time AI credit top-up payment capture webhooks idempotently
    if (eventType === 'payment.captured') {
      const paymentEntity = payload?.payload?.payment?.entity;
      const paymentOrgId = paymentEntity?.notes?.organization_id ?? null;
      const packCode = paymentEntity?.notes?.pack_code ?? null;
      const pack = AI_CREDIT_TOPUP_PACKS.find((p) => p.code === packCode);

      if (paymentOrgId && pack) {
        const topUpKey = `topup_${paymentEntity?.id || paymentEntity?.order_id || eventId}`;
        const alreadyCredited = await this.billingEventRepository.findOne({
          where: { eventId: topUpKey },
        });
        if (!alreadyCredited) {
          const sub = await this.ensureOrganizationSubscription(paymentOrgId);
          sub.bonusAiCredits = Number(sub.bonusAiCredits ?? 0) + pack.credits;
          await this.subscriptionRepository.save(sub);

          await this.billingEventRepository.save(
            this.billingEventRepository.create({
              eventId: topUpKey,
              eventType: 'topup.webhook_credited',
              organizationId: paymentOrgId,
              razorpaySubscriptionId: sub.razorpaySubscriptionId,
              payload: {
                packCode: pack.code,
                credits: pack.credits,
                paymentId: paymentEntity?.id ?? null,
                orderId: paymentEntity?.order_id ?? null,
              },
            }),
          );
        }

        await this.billingEventRepository.save(
          this.billingEventRepository.create({
            eventId,
            eventType,
            organizationId: paymentOrgId,
            razorpaySubscriptionId: null,
            payload: (payload ?? {}) as Record<string, unknown>,
          }),
        );
        return { received: true, duplicate: false, eventType };
      }
    }

    const subEntity = payload?.payload?.subscription?.entity;
    const rzpSubId = subEntity?.id ?? null;
    const notesOrgId = subEntity?.notes?.organization_id ?? null;
    const notesPlanCode = subEntity?.notes?.plan_code ?? null;

    let subscription: OrganizationSubscription | null = null;
    if (rzpSubId) {
      subscription = await this.subscriptionRepository.findOne({
        where: { razorpaySubscriptionId: rzpSubId },
        relations: { plan: true },
      });
    }
    if (!subscription && notesOrgId) {
      subscription = await this.subscriptionRepository.findOne({
        where: { organizationId: notesOrgId },
        relations: { plan: true },
      });
    }

    if (subscription) {
      if (notesPlanCode) {
        const plans = await this.getPlans();
        const matchedPlan = plans.find((p) => p.code === notesPlanCode);
        if (matchedPlan) {
          subscription.planId = matchedPlan.id;
          subscription.plan = matchedPlan;
        }
      }

      if (rzpSubId) {
        subscription.razorpaySubscriptionId = rzpSubId;
      }
      if (subEntity?.customer_id) {
        subscription.razorpayCustomerId = subEntity.customer_id;
      }
      if (subEntity?.current_start) {
        subscription.currentPeriodStart = new Date(subEntity.current_start * 1000);
      }
      if (subEntity?.current_end) {
        subscription.currentPeriodEnd = new Date(subEntity.current_end * 1000);
      }

      switch (eventType) {
        case 'subscription.authenticated':
        case 'subscription.activated':
        case 'subscription.charged':
          subscription.status = 'active';
          subscription.cancelAtPeriodEnd = false;
          break;
        case 'subscription.pending':
          subscription.status = 'past_due';
          break;
        case 'subscription.halted':
          subscription.status = 'halted';
          break;
        case 'subscription.cancelled':
        case 'subscription.completed':
          subscription.status = 'cancelled';
          subscription.cancelAtPeriodEnd = true;
          break;
        default:
          break;
      }

      await this.subscriptionRepository.save(subscription);
    }

    await this.billingEventRepository.save(
      this.billingEventRepository.create({
        eventId,
        eventType,
        organizationId: subscription?.organizationId ?? notesOrgId,
        razorpaySubscriptionId: rzpSubId,
        payload: (payload ?? {}) as Record<string, unknown>,
      }),
    );

    return { received: true, duplicate: false, eventType };
  }

  /**
   * Atomically validates subscription status and consumes 1 AI generation run.
   * Uses the monthly plan allowance first (including any custom per-org limit),
   * then automatically falls back to purchased rollover bonus_ai_credits.
   */
  async assertAndConsumeAiGenerationQuota(
    organizationId: string | null | undefined,
  ): Promise<{ source: 'monthly_plan' | 'bonus_credits' }> {
    if (!organizationId) {
      return { source: 'monthly_plan' };
    }

    const subscription = await this.ensureOrganizationSubscription(organizationId);
    this.assertSubscriptionActiveForUsage(subscription);

    const { monthlyAiGenerations: monthlyLimit } = this.resolveEffectiveLimits(subscription);
    const periodYm = getCurrentPeriodYm();

    return this.dataSource.transaction(async (manager) => {
      const usageRepo = manager.getRepository(OrganizationUsageMonthly);
      const subRepo = manager.getRepository(OrganizationSubscription);

      let usage = await usageRepo.findOne({
        where: { organizationId, periodYm },
        lock: { mode: 'pessimistic_write' },
      });

      if (!usage) {
        usage = usageRepo.create({
          organizationId,
          periodYm,
          aiGenerationsUsed: 0,
          whatsappMessagesSent: 0,
        });
      }

      if (usage.aiGenerationsUsed < monthlyLimit) {
        usage.aiGenerationsUsed += 1;
        await usageRepo.save(usage);
        return { source: 'monthly_plan' as const };
      }

      // Monthly quota exhausted — check rollover bonus AI credits
      const lockedSub =
        (await subRepo.findOne({
          where: { organizationId },
          lock: { mode: 'pessimistic_write' },
        })) ?? subscription;

      const availableBonus = Math.max(0, Number(lockedSub.bonusAiCredits ?? 0));
      if (availableBonus > 0) {
        lockedSub.bonusAiCredits = availableBonus - 1;
        await subRepo.save(lockedSub);

        usage.aiGenerationsUsed += 1;
        await usageRepo.save(usage);
        return { source: 'bonus_credits' as const };
      }

      throw new ForbiddenException(
        `Monthly AI generation quota reached (${usage.aiGenerationsUsed}/${monthlyLimit} used on ${subscription.plan.name}, 0 bonus credits remaining). Buy an instant AI Credit Top-Up Pack or upgrade your plan in Organization Billing to continue generating questions.`,
      );
    });
  }

  /**
   * Validates active seat capacity for adding students or teachers to an organization.
   */
  async assertSeatQuota(
    organizationId: string,
    role: 'student' | 'teacher',
    additionalCount = 1,
  ): Promise<{ remaining: number; limit: number; used: number }> {
    const subscription = await this.ensureOrganizationSubscription(organizationId);
    this.assertSubscriptionActiveForUsage(subscription);

    const limits = this.resolveEffectiveLimits(subscription);
    const { studentsUsed, teachersUsed } = await this.getSeatCounts(organizationId);
    const used = role === 'student' ? studentsUsed : teachersUsed;
    const limit = role === 'student' ? limits.maxStudents : limits.maxTeachers;
    const remaining = Math.max(0, limit - used);

    if (used + additionalCount > limit) {
      throw new ForbiddenException(
        `${role === 'student' ? 'Student' : 'Teacher'} seat limit reached (${used}/${limit} on ${subscription.plan.name}). Upgrade your plan or contact support for custom capacity in Organization Billing.`,
      );
    }

    return { remaining, limit, used };
  }

  async incrementWhatsAppUsage(organizationId: string | null | undefined): Promise<void> {
    if (!organizationId) return;
    const periodYm = getCurrentPeriodYm();
    let usage = await this.usageRepository.findOne({
      where: { organizationId, periodYm },
    });
    if (!usage) {
      usage = this.usageRepository.create({
        organizationId,
        periodYm,
        aiGenerationsUsed: 0,
        whatsappMessagesSent: 1,
      });
    } else {
      usage.whatsappMessagesSent += 1;
    }
    await this.usageRepository.save(usage);
  }

  private assertSubscriptionActiveForUsage(subscription: OrganizationSubscription): void {
    if (subscription.status === 'halted' || subscription.status === 'cancelled') {
      throw new ForbiddenException(
        `Your organization subscription is currently ${subscription.status}. Renew or upgrade in Organization Billing to continue.`,
      );
    }

    if (
      subscription.status === 'trialing' &&
      subscription.trialEndsAt &&
      new Date() > new Date(subscription.trialEndsAt)
    ) {
      throw new ForbiddenException(
        'Your 14-day Free Trial has ended. Please upgrade to a Starter, Institute, or Pro plan in Organization Billing.',
      );
    }
  }
}
