import { describe, it, expect, vi } from 'vitest';
import { ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import { BillingService } from './billing.service.js';
import { AI_CREDIT_TOPUP_PACKS } from './utils/razorpay-signature.util.js';
import { UserRole } from '../users/enums/user-role.enum.js';

describe('BillingService — Production Sandbox Guard', () => {
  function createService(envMap: Record<string, unknown>) {
    const starterPlan = {
      id: 'plan-starter',
      code: 'starter',
      name: 'Starter',
      priceInrPaise: 99900,
      maxStudents: 150,
      maxTeachers: 5,
      monthlyAiGenerations: 60,
      isActive: true,
      razorpayPlanId: null,
    };

    const planRepo = {
      find: vi.fn().mockResolvedValue([starterPlan]),
      findOne: vi.fn().mockResolvedValue(starterPlan),
      create: vi.fn((x) => x),
      save: vi.fn(async (x) => x),
    } as any;

    const subscriptionRepo = {
      findOne: vi.fn().mockResolvedValue({
        id: 'sub-1',
        organizationId: 'org-1',
        planId: starterPlan.id,
        plan: starterPlan,
        status: 'trialing',
        bonusAiCredits: 0,
      }),
      create: vi.fn((x) => x),
      save: vi.fn(async (x) => x),
    } as any;

    const usageRepo = {
      findOne: vi.fn().mockResolvedValue(null),
      create: vi.fn((x) => x),
      save: vi.fn(async (x) => x),
    } as any;

    const eventRepo = {
      findOne: vi.fn().mockResolvedValue(null),
      create: vi.fn((x) => x),
      save: vi.fn(async (x) => x),
    } as any;

    const orgRepo = {
      findOne: vi.fn().mockResolvedValue({ id: 'org-1', name: 'Test Academy' }),
    };

    const dataSource = {
      getRepository: vi.fn(() => orgRepo),
    } as any;

    const configService = {
      get: vi.fn((key: string) => envMap[key]),
    } as any;

    return new BillingService(
      planRepo,
      subscriptionRepo,
      usageRepo,
      eventRepo,
      dataSource,
      configService,
    );
  }

  const adminUser = {
    userId: 'admin-1',
    role: UserRole.ADMIN,
    platformRole: 'admin',
  };

  it('blocks sandbox subscription checkout and verification in production when Razorpay keys are missing', async () => {
    const service = createService({ NODE_ENV: 'production' });

    await expect(
      service.createSubscriptionCheckout('org-1', { planCode: 'starter' }, adminUser),
    ).rejects.toThrow(ServiceUnavailableException);

    await expect(
      service.verifyCheckoutPayment(
        'org-1',
        { planCode: 'starter', razorpaySubscriptionId: 'sub_sandbox_123', mode: 'sandbox' },
        adminUser,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('blocks sandbox top-up order creation and verification in production when Razorpay keys are missing', async () => {
    const service = createService({ NODE_ENV: 'production' });
    const packCode = AI_CREDIT_TOPUP_PACKS[0].code;

    await expect(
      service.createTopUpOrder('org-1', { packCode }, adminUser),
    ).rejects.toThrow(ServiceUnavailableException);

    await expect(
      service.verifyTopUpOrder(
        'org-1',
        { packCode, razorpayOrderId: 'order_sandbox_123', mode: 'sandbox' },
        adminUser,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows sandbox checkout in development or when ALLOW_SANDBOX_BILLING=true', async () => {
    const stagingService = createService({
      NODE_ENV: 'production',
      ALLOW_SANDBOX_BILLING: true,
    });

    const checkout = await stagingService.createSubscriptionCheckout(
      'org-1',
      { planCode: 'starter' },
      adminUser,
    );
    expect(checkout.mode).toBe('sandbox');
  });
});
