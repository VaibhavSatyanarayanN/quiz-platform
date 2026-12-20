import { createHmac } from 'node:crypto';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { BillingService } from './billing.service.js';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  getCurrentPeriodYm,
  verifyRazorpayOrderSignature,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from './utils/razorpay-signature.util.js';
import { OrganizationRole } from '../organizations/enums/organization-role.enum.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';

describe('Phase 4: Razorpay Billing, Webhook Security & Quota Enforcement', () => {
  describe('HMAC-SHA256 Signature Verification Utilities', () => {
    it('verifies valid Razorpay webhook signatures and rejects tampered payloads', () => {
      const secret = 'rzp_webhook_secret_test_123';
      const rawBody = Buffer.from(
        JSON.stringify({ event: 'subscription.activated', payload: { subscription: { entity: { id: 'sub_123' } } } }),
        'utf8',
      );
      const validSig = createHmac('sha256', secret).update(rawBody).digest('hex');

      expect(verifyRazorpayWebhookSignature(rawBody, validSig, secret)).toBe(true);
      expect(verifyRazorpayWebhookSignature(rawBody, 'deadbeef', secret)).toBe(false);
      expect(
        verifyRazorpayWebhookSignature(
          Buffer.from('{"event":"tampered"}', 'utf8'),
          validSig,
          secret,
        ),
      ).toBe(false);
    });

    it('verifies Razorpay subscription checkout callback signature', () => {
      const secret = 'rzp_test_key_secret_456';
      const paymentId = 'pay_999';
      const subscriptionId = 'sub_888';
      const sig = createHmac('sha256', secret)
        .update(`${paymentId}|${subscriptionId}`)
        .digest('hex');

      expect(verifyRazorpayPaymentSignature(paymentId, subscriptionId, sig, secret)).toBe(true);
      expect(verifyRazorpayPaymentSignature('pay_other', subscriptionId, sig, secret)).toBe(false);
    });

    it('verifies Razorpay one-time order checkout signature for AI top-up packs', () => {
      const secret = 'rzp_test_key_secret_456';
      const orderId = 'order_topup_1';
      const paymentId = 'pay_topup_1';
      const sig = createHmac('sha256', secret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      expect(verifyRazorpayOrderSignature(orderId, paymentId, sig, secret)).toBe(true);
      expect(verifyRazorpayOrderSignature(orderId, 'pay_tampered', sig, secret)).toBe(false);
    });
  });

  describe('BillingService Core Flows & Quota Guards', () => {
    let service: BillingService;
    let plansStore: any[];
    let subsStore: Map<string, any>;
    let usageStore: Map<string, any>;
    let eventsStore: Map<string, any>;
    let membersList: any[];
    let configValues: Record<string, string>;

    const orgAdmin: AuthenticatedUser = {
      userId: 'org-admin-1',
      role: UserRole.CREATOR,
    };

    const platformAdmin: AuthenticatedUser = {
      userId: 'super-1',
      role: UserRole.ADMIN,
      platformRole: 'platform_admin',
    };

    const teacherUser: AuthenticatedUser = {
      userId: 'teacher-1',
      role: UserRole.CREATOR,
    };

    beforeEach(() => {
      plansStore = DEFAULT_SUBSCRIPTION_PLANS.map((p, idx) => ({
        id: `plan-${idx + 1}`,
        ...p,
        razorpayPlanId: null,
        isActive: true,
      }));
      subsStore = new Map();
      usageStore = new Map();
      eventsStore = new Map();
      membersList = [
        { organizationId: 'org-1', userId: 'org-admin-1', role: OrganizationRole.ADMIN, isActive: true },
        { organizationId: 'org-1', userId: 'teacher-1', role: OrganizationRole.TEACHER, isActive: true },
      ];
      configValues = {
        RAZORPAY_WEBHOOK_SECRET: 'whsec_test_secret_789',
      };

      const planRepo = {
        find: vi.fn(() => Promise.resolve([...plansStore])),
        create: vi.fn((d: any) => ({ id: `plan-new-${plansStore.length + 1}`, ...d })),
        save: vi.fn((p: any) => {
          plansStore.push(p);
          return Promise.resolve(p);
        }),
      };

      const subRepo = {
        findOne: vi.fn(({ where }: any) => {
          if (where.organizationId) {
            return Promise.resolve(subsStore.get(where.organizationId) ?? null);
          }
          if (where.razorpaySubscriptionId) {
            for (const s of subsStore.values()) {
              if (s.razorpaySubscriptionId === where.razorpaySubscriptionId) {
                return Promise.resolve(s);
              }
            }
          }
          return Promise.resolve(null);
        }),
        create: vi.fn((d: any) => ({ id: 'sub-rec-1', ...d })),
        save: vi.fn((s: any) => {
          if (!s.plan) {
            s.plan = plansStore.find((p) => p.id === s.planId);
          }
          subsStore.set(s.organizationId, s);
          return Promise.resolve(s);
        }),
      };

      const usageRepo = {
        findOne: vi.fn(({ where }: any) =>
          Promise.resolve(usageStore.get(`${where.organizationId}:${where.periodYm}`) ?? null),
        ),
        create: vi.fn((d: any) => ({ id: 'usage-1', ...d })),
        save: vi.fn((u: any) => {
          usageStore.set(`${u.organizationId}:${u.periodYm}`, u);
          return Promise.resolve(u);
        }),
      };

      const eventRepo = {
        findOne: vi.fn(({ where }: any) => Promise.resolve(eventsStore.get(where.eventId) ?? null)),
        find: vi.fn(({ where }: any) =>
          Promise.resolve(
            [...eventsStore.values()].filter((e) => e.organizationId === where.organizationId),
          ),
        ),
        create: vi.fn((d: any) => ({ id: `evt-${eventsStore.size + 1}`, processedAt: new Date(), ...d })),
        save: vi.fn((e: any) => {
          eventsStore.set(e.eventId, e);
          return Promise.resolve(e);
        }),
      };

      const orgRepo = {
        findOne: vi.fn(({ where }: any) =>
          Promise.resolve(
            where.id === 'org-1' ? { id: 'org-1', name: 'Apex Coaching', slug: 'apex' } : null,
          ),
        ),
      };

      const memberRepo = {
        findOne: vi.fn(({ where }: any) =>
          Promise.resolve(
            membersList.find(
              (m) => m.organizationId === where.organizationId && m.userId === where.userId,
            ) ?? null,
          ),
        ),
        find: vi.fn(({ where }: any) =>
          Promise.resolve(membersList.filter((m) => m.organizationId === where.organizationId)),
        ),
      };

      const dataSource = {
        getRepository: vi.fn((entity: any) => {
          if (entity.name === 'Organization') return orgRepo;
          if (entity.name === 'OrganizationMember') return memberRepo;
          if (entity.name === 'OrganizationUsageMonthly') return usageRepo;
          return { find: vi.fn().mockResolvedValue([]) };
        }),
        transaction: vi.fn(async (cb: any) =>
          cb({
            getRepository: vi.fn((entity: any) => {
              if (entity?.name === 'OrganizationSubscription') return subRepo;
              return usageRepo;
            }),
          }),
        ),
      };

      const configService = {
        get: vi.fn((key: string) => configValues[key]),
      };

      service = new BillingService(
        planRepo as any,
        subRepo as any,
        usageRepo as any,
        eventRepo as any,
        dataSource as any,
        configService as any,
      );
    });

    it('auto-provisions 14-day Free Trial and reports live usage meters', async () => {
      const summary = await service.getOrganizationBillingSummary('org-1', orgAdmin);
      expect(summary.plan.code).toBe('free_trial');
      expect(summary.subscription.status).toBe('trialing');
      expect(summary.usage.teachersUsed).toBe(2);
      expect(summary.usage.studentsUsed).toBe(0);
      expect(summary.usage.aiGenerationsUsed).toBe(0);
      expect(summary.usage.monthlyAiGenerations).toBe(10);
      expect(summary.availablePlans).toHaveLength(4);
    });

    it('enforces monthly AI generation quota atomically and blocks when exhausted', async () => {
      const periodYm = getCurrentPeriodYm();
      // Pre-seed 9/10 generations used on free_trial
      usageStore.set(`org-1:${periodYm}`, {
        id: 'u-1',
        organizationId: 'org-1',
        periodYm,
        aiGenerationsUsed: 9,
        whatsappMessagesSent: 0,
      });

      // 10th generation succeeds
      await service.assertAndConsumeAiGenerationQuota('org-1');
      expect(usageStore.get(`org-1:${periodYm}`).aiGenerationsUsed).toBe(10);

      // 11th generation is rejected with upgrade prompt
      await expect(service.assertAndConsumeAiGenerationQuota('org-1')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('enforces student and teacher seat limits from active plan', async () => {
      // free_trial has maxTeachers = 2, and membersList already has 2 non-student members
      await expect(service.assertSeatQuota('org-1', 'teacher', 1)).rejects.toThrow(
        ForbiddenException,
      );

      // Students currently 0/30 -> allowed
      const studentCheck = await service.assertSeatQuota('org-1', 'student', 1);
      expect(studentCheck.remaining).toBe(30);
    });

    it('rejects usage when subscription is halted or trial expired', async () => {
      const sub = await service.ensureOrganizationSubscription('org-1');
      sub.status = 'halted';
      subsStore.set('org-1', sub);

      await expect(service.assertAndConsumeAiGenerationQuota('org-1')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('supports sandbox checkout + activation when Razorpay keys are unconfigured', async () => {
      const checkout = await service.createSubscriptionCheckout(
        'org-1',
        { planCode: 'starter' },
        orgAdmin,
      );
      expect(checkout.mode).toBe('sandbox');
      expect(checkout.subscriptionId).toMatch(/^sub_sandbox_/);

      const verified = await service.verifyCheckoutPayment(
        'org-1',
        {
          planCode: 'starter',
          razorpaySubscriptionId: checkout.subscriptionId,
          mode: 'sandbox',
        },
        orgAdmin,
      );
      expect(verified.activated).toBe(true);
      expect(verified.planCode).toBe('starter');
      expect(subsStore.get('org-1').status).toBe('active');
    });

    it('processes Razorpay webhooks idempotently and updates subscription status', async () => {
      const sub = await service.ensureOrganizationSubscription('org-1');
      sub.razorpaySubscriptionId = 'sub_live_123';
      subsStore.set('org-1', sub);

      const payload = {
        event: 'subscription.activated',
        payload: {
          subscription: {
            entity: {
              id: 'sub_live_123',
              customer_id: 'cust_live_1',
              current_start: Math.floor(Date.now() / 1000),
              current_end: Math.floor(Date.now() / 1000) + 30 * 86400,
              notes: { organization_id: 'org-1', plan_code: 'institute' },
            },
          },
        },
      };

      const rawBody = Buffer.from(JSON.stringify(payload), 'utf8');
      const sig = createHmac('sha256', configValues.RAZORPAY_WEBHOOK_SECRET)
        .update(rawBody)
        .digest('hex');

      // Invalid signature rejected
      await expect(
        service.handleRazorpayWebhook(rawBody, 'invalid_sig', 'evt_1', payload),
      ).rejects.toThrow(UnauthorizedException);

      // Valid webhook activates Institute plan
      const first = await service.handleRazorpayWebhook(rawBody, sig, 'evt_1', payload);
      expect(first).toEqual({ received: true, duplicate: false, eventType: 'subscription.activated' });
      expect(subsStore.get('org-1').status).toBe('active');
      expect(subsStore.get('org-1').plan.code).toBe('institute');

      // Replay with same eventId is idempotently ignored
      const duplicate = await service.handleRazorpayWebhook(rawBody, sig, 'evt_1', payload);
      expect(duplicate).toEqual({ received: true, duplicate: true, eventType: 'subscription.activated' });
    });

    it('restricts manual plan override to platform admins only', async () => {
      await expect(
        service.adminOverrideOrganizationPlan('org-1', { planCode: 'pro' }, teacherUser),
      ).rejects.toThrow(ForbiddenException);

      const override = await service.adminOverrideOrganizationPlan(
        'org-1',
        { planCode: 'pro', durationDays: 90, reason: 'Annual offline NEFT payment' },
        platformAdmin,
      );
      expect(override.updated).toBe(true);
      expect(override.planCode).toBe('pro');
      expect(subsStore.get('org-1').plan.code).toBe('pro');
      expect(subsStore.get('org-1').status).toBe('active');
    });

    it('draws from rollover bonusAiCredits automatically after monthly quota is exhausted', async () => {
      const periodYm = getCurrentPeriodYm();
      const sub = await service.ensureOrganizationSubscription('org-1');
      sub.bonusAiCredits = 2;
      subsStore.set('org-1', sub);

      usageStore.set(`org-1:${periodYm}`, {
        id: 'u-1',
        organizationId: 'org-1',
        periodYm,
        aiGenerationsUsed: 10, // free_trial monthly cap = 10 already exhausted
        whatsappMessagesSent: 0,
      });

      const first = await service.assertAndConsumeAiGenerationQuota('org-1');
      expect(first.source).toBe('bonus_credits');
      expect(subsStore.get('org-1').bonusAiCredits).toBe(1);

      const second = await service.assertAndConsumeAiGenerationQuota('org-1');
      expect(second.source).toBe('bonus_credits');
      expect(subsStore.get('org-1').bonusAiCredits).toBe(0);

      await expect(service.assertAndConsumeAiGenerationQuota('org-1')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('purchases AI credit top-up packs idempotently in sandbox mode and via payment.captured webhook', async () => {
      const order = await service.createTopUpOrder('org-1', { packCode: 'pack_300' }, orgAdmin);
      expect(order.mode).toBe('sandbox');
      expect(order.credits).toBe(300);

      const credited = await service.verifyTopUpOrder(
        'org-1',
        { packCode: 'pack_300', razorpayOrderId: order.orderId, mode: 'sandbox' },
        orgAdmin,
      );
      expect(credited.credited).toBe(true);
      expect(credited.bonusAiCredits).toBe(300);

      // Replaying verify on same orderId must not double-credit
      const replay = await service.verifyTopUpOrder(
        'org-1',
        { packCode: 'pack_300', razorpayOrderId: order.orderId, mode: 'sandbox' },
        orgAdmin,
      );
      expect(replay.duplicate).toBe(true);
      expect(replay.bonusAiCredits).toBe(300);

      // payment.captured webhook credits +100 pack cleanly
      const whPayload = {
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_wh_100',
              order_id: 'order_wh_100',
              notes: { organization_id: 'org-1', pack_code: 'pack_100' },
            },
          },
        },
      };
      const rawBody = Buffer.from(JSON.stringify(whPayload), 'utf8');
      const sig = createHmac('sha256', configValues.RAZORPAY_WEBHOOK_SECRET)
        .update(rawBody)
        .digest('hex');

      await service.handleRazorpayWebhook(rawBody, sig, 'evt_topup_wh_1', whPayload);
      expect(subsStore.get('org-1').bonusAiCredits).toBe(400);
    });

    it('applies superadmin custom per-org AI & seat limits beyond Pro defaults', async () => {
      const res = await service.adminOverrideOrganizationPlan(
        'org-1',
        {
          planCode: 'pro',
          customMonthlyAiGenerations: 2500,
          customMaxStudents: 5000,
          customMaxTeachers: 100,
          grantBonusAiCredits: 500,
          reason: 'Multi-branch enterprise annual deal',
        },
        platformAdmin,
      );

      expect(res.bonusAiCredits).toBe(500);
      expect(res.effectiveLimits).toEqual({
        maxStudents: 5000,
        maxTeachers: 100,
        monthlyAiGenerations: 2500,
        hasCustomLimits: true,
      });

      const summary = await service.getOrganizationBillingSummary('org-1', orgAdmin);
      expect(summary.usage.monthlyAiGenerations).toBe(2500);
      expect(summary.usage.maxStudents).toBe(5000);
      expect(summary.usage.bonusAiCredits).toBe(500);
      expect(summary.subscription.hasCustomLimits).toBe(true);
    });

    it('supports dedicated Custom / Enterprise plan assignment by superadmin while hiding it from self-serve checkout', async () => {
      const assigned = await service.adminOverrideOrganizationPlan(
        'org-1',
        {
          planCode: 'custom',
          status: 'active',
          durationDays: 365,
          customMonthlyAiGenerations: 4000,
          customMaxStudents: 10000,
          customMaxTeachers: 250,
          reason: 'Multi-branch annual contract',
        },
        platformAdmin,
      );

      expect(assigned.planCode).toBe('custom');
      expect(assigned.planName).toBe('Custom / Enterprise');
      expect(assigned.effectiveLimits).toEqual({
        maxStudents: 10000,
        maxTeachers: 250,
        monthlyAiGenerations: 4000,
        hasCustomLimits: true,
      });

      const summary = await service.getOrganizationBillingSummary('org-1', orgAdmin);
      expect(summary.plan.code).toBe('custom');
      expect(summary.availablePlans.some((p) => p.code === 'custom')).toBe(false);

      await expect(
        service.createSubscriptionCheckout('org-1', { planCode: 'custom' }, orgAdmin),
      ).rejects.toThrow(/Custom \/ Enterprise/i);
    });
  });
});
