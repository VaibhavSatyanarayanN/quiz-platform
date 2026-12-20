import React, { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { useAdminOrganizations } from '@/features/admin/hooks/use-admin';
import {
  useCancelSubscription,
  useCreateTopUpOrder,
  useOrganizationBilling,
  useSubscribeOrganization,
  useVerifyCheckout,
  useVerifyTopUpOrder,
} from '../hooks/use-billing';
import type {
  CreateCheckoutResponse,
  CreateTopUpOrderResponse,
  TopUpPackCode,
} from '../types/billing.types';
import {
  openRazorpayOrderCheckout,
  openRazorpaySubscriptionCheckout,
} from '../utils/razorpay-checkout';
import { Badge } from '@/components/ui/Badge/Badge';
import { Button } from '@/components/ui/Button/Button';
import { Modal } from '@/components/ui/Modal/Modal';
import { Alert } from '@/components/feedback/Alert';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import {
  calculateUsagePercent,
  formatBillingStatusLabel,
  formatInrFromPaise,
  getDaysRemaining,
  getUsageTone,
} from '@/lib/utils/billing';
import { formatDate } from '@/lib/utils/formatters';
import styles from './OrganizationBillingPage.module.css';

export const OrganizationBillingPage: React.FC = () => {
  const { user, isPlatformAdmin, currentOrganization } = useAuth();
  const organizationId = currentOrganization?.organizationId || '';
  const orgRole = currentOrganization?.role || user?.role || 'user';
  const canManageBilling = isPlatformAdmin || orgRole === 'admin' || user?.role === 'admin';

  const { data: billing, isLoading, error, refetch } = useOrganizationBilling(organizationId);
  const { data: adminOrgsData, isLoading: isAdminOrgsLoading } = useAdminOrganizations(
    Boolean(isPlatformAdmin && !organizationId),
  );
  const subscribeMutation = useSubscribeOrganization();
  const verifyMutation = useVerifyCheckout();
  const createTopUpMutation = useCreateTopUpOrder();
  const verifyTopUpMutation = useVerifyTopUpOrder();
  const cancelMutation = useCancelSubscription();

  const [banner, setBanner] = useState<{
    variant: 'success' | 'danger' | 'warning';
    text: string;
  } | null>(null);
  const [activePlanLoading, setActivePlanLoading] = useState<string | null>(null);
  const [activePackLoading, setActivePackLoading] = useState<TopUpPackCode | null>(null);
  const [sandboxCheckout, setSandboxCheckout] = useState<CreateCheckoutResponse | null>(null);
  const [sandboxTopUp, setSandboxTopUp] = useState<CreateTopUpOrderResponse | null>(null);

  if (!organizationId) {
    if (isPlatformAdmin) {
      const orgs = adminOrgsData?.items ?? [];
      return (
        <div className={styles.page}>
          <header className={styles.header}>
            <div>
              <h1 className={styles.title}>Organization Plans & Billing</h1>
              <p className={styles.subtitle}>
                Select an organization to inspect live usage meters, switch plans, configure custom Enterprise quotas, or grant rollover AI credits.
              </p>
            </div>
            <Link to="/admin/organizations">
              <Button variant="outline" size="sm">
                Manage Organizations
              </Button>
            </Link>
          </header>

          {isAdminOrgsLoading ? (
            <LoadingSpinner message="Loading organizations..." />
          ) : orgs.length === 0 ? (
            <Alert variant="warning">
              No organizations exist yet. Create an organization first to assign a subscription plan.
            </Alert>
          ) : (
            <div className={styles.topUpGrid}>
              {orgs.map((org) => (
                <div key={org.id} className={styles.topUpCard}>
                  <div className={styles.topUpHeader}>
                    <h2 className={styles.topUpTitle}>{org.name}</h2>
                    <Badge variant={org.isActive ? 'success' : 'neutral'} size="sm">
                      {org.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <p className={styles.planDesc}>
                    {org.creatorsCount} {org.creatorsCount === 1 ? 'creator' : 'creators'} · Created{' '}
                    {formatDate(org.createdAt)}
                  </p>
                  <Link to={`/admin/organizations/${org.id}/plan`}>
                    <Button variant="primary" size="sm" style={{ width: '100%' }}>
                      Edit Plan & Quotas
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className={styles.page}>
        <Alert variant="warning">
          Billing & quotas are scoped to an organization. Join or create an organization workspace to manage plans.
        </Alert>
      </div>
    );
  }

  if (isLoading) {
    return <LoadingSpinner message="Loading subscription and usage telemetry..." />;
  }

  if (error || !billing) {
    return (
      <div className={styles.page}>
        <Alert variant="danger">
          {(error as Error)?.message || 'Failed to load billing summary.'}
        </Alert>
        <div>
          <Button variant="primary" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const handleUpgrade = async (planCode: string) => {
    setBanner(null);
    setActivePlanLoading(planCode);
    try {
      const checkout = await subscribeMutation.mutateAsync({ organizationId, planCode });

      if (checkout.mode === 'sandbox' || !checkout.keyId) {
        setSandboxCheckout(checkout);
        setActivePlanLoading(null);
        return;
      }

      await openRazorpaySubscriptionCheckout({
        keyId: checkout.keyId,
        subscriptionId: checkout.subscriptionId,
        organizationName: checkout.organizationName,
        planName: checkout.planName,
        email: user?.email || checkout.prefillEmail || undefined,
        username: user?.username,
        onSuccess: (rzpRes) => {
          verifyMutation.mutate(
            {
              organizationId,
              data: {
                planCode: checkout.planCode,
                razorpaySubscriptionId: rzpRes.razorpay_subscription_id || checkout.subscriptionId,
                razorpayPaymentId: rzpRes.razorpay_payment_id,
                razorpaySignature: rzpRes.razorpay_signature,
                mode: 'razorpay',
              },
            },
            {
              onSuccess: (verified) => {
                setBanner({
                  variant: 'success',
                  text: `Payment verified! Your organization is now active on the ${verified.planName} plan.`,
                });
                setActivePlanLoading(null);
              },
              onError: (err) => {
                setBanner({
                  variant: 'danger',
                  text:
                    err instanceof Error
                      ? err.message
                      : 'Payment was completed but signature verification failed. Contact support.',
                });
                setActivePlanLoading(null);
              },
            },
          );
        },
        onDismiss: () => {
          setActivePlanLoading(null);
        },
      });
    } catch (err) {
      setBanner({
        variant: 'danger',
        text: err instanceof Error ? err.message : 'Unable to start Razorpay checkout.',
      });
      setActivePlanLoading(null);
    }
  };

  const handleBuyTopUp = async (packCode: TopUpPackCode) => {
    setBanner(null);
    setActivePackLoading(packCode);
    try {
      const order = await createTopUpMutation.mutateAsync({ organizationId, packCode });

      if (order.mode === 'sandbox' || !order.keyId) {
        setSandboxTopUp(order);
        setActivePackLoading(null);
        return;
      }

      await openRazorpayOrderCheckout({
        keyId: order.keyId,
        orderId: order.orderId,
        amountInrPaise: order.amountInrPaise,
        organizationName: order.organizationName,
        packName: order.packName,
        email: user?.email || undefined,
        username: user?.username,
        onSuccess: (rzpRes) => {
          verifyTopUpMutation.mutate(
            {
              organizationId,
              data: {
                packCode: order.packCode,
                razorpayOrderId: rzpRes.razorpay_order_id || order.orderId,
                razorpayPaymentId: rzpRes.razorpay_payment_id,
                razorpaySignature: rzpRes.razorpay_signature,
                mode: 'razorpay',
              },
            },
            {
              onSuccess: (res) => {
                setBanner({
                  variant: 'success',
                  text: `Added +${res.creditsAdded} AI runs! Your rollover bonus balance is now ${res.bonusAiCredits} runs.`,
                });
                setActivePackLoading(null);
              },
              onError: (err) => {
                setBanner({
                  variant: 'danger',
                  text:
                    err instanceof Error
                      ? err.message
                      : 'Top-up payment signature verification failed.',
                });
                setActivePackLoading(null);
              },
            },
          );
        },
        onDismiss: () => {
          setActivePackLoading(null);
        },
      });
    } catch (err) {
      setBanner({
        variant: 'danger',
        text: err instanceof Error ? err.message : 'Unable to start top-up checkout.',
      });
      setActivePackLoading(null);
    }
  };

  const handleConfirmSandboxActivation = () => {
    if (!sandboxCheckout) return;
    verifyMutation.mutate(
      {
        organizationId,
        data: {
          planCode: sandboxCheckout.planCode,
          razorpaySubscriptionId: sandboxCheckout.subscriptionId,
          mode: 'sandbox',
        },
      },
      {
        onSuccess: (verified) => {
          setSandboxCheckout(null);
          setBanner({
            variant: 'success',
            text: `Sandbox activation complete — ${billing.organizationName} is now on the ${verified.planName} plan.`,
          });
        },
        onError: (err) => {
          setSandboxCheckout(null);
          setBanner({
            variant: 'danger',
            text: err instanceof Error ? err.message : 'Sandbox plan activation failed.',
          });
        },
      },
    );
  };

  const handleConfirmSandboxTopUp = () => {
    if (!sandboxTopUp) return;
    verifyTopUpMutation.mutate(
      {
        organizationId,
        data: {
          packCode: sandboxTopUp.packCode,
          razorpayOrderId: sandboxTopUp.orderId,
          mode: 'sandbox',
        },
      },
      {
        onSuccess: (res) => {
          setSandboxTopUp(null);
          setBanner({
            variant: 'success',
            text: `Sandbox top-up credited: +${res.creditsAdded} AI runs added (rollover balance: ${res.bonusAiCredits} runs).`,
          });
        },
        onError: (err) => {
          setSandboxTopUp(null);
          setBanner({
            variant: 'danger',
            text: err instanceof Error ? err.message : 'Sandbox top-up failed.',
          });
        },
      },
    );
  };

  const handleCancelSubscription = () => {
    if (!window.confirm('Cancel your active subscription? Usage quotas will pause once cancelled.')) {
      return;
    }
    cancelMutation.mutate(organizationId, {
      onSuccess: () => {
        setBanner({
          variant: 'warning',
          text: 'Subscription has been cancelled. You can re-subscribe anytime below.',
        });
      },
      onError: (err) => {
        setBanner({
          variant: 'danger',
          text: err instanceof Error ? err.message : 'Failed to cancel subscription.',
        });
      },
    });
  };

  const trialDaysLeft =
    billing.subscription.status === 'trialing'
      ? getDaysRemaining(billing.subscription.trialEndsAt)
      : null;

  const bonusAiCredits = billing.usage.bonusAiCredits ?? billing.subscription.bonusAiCredits ?? 0;
  const aiExhausted =
    billing.usage.aiGenerationsUsed >= billing.usage.monthlyAiGenerations && bonusAiCredits <= 0;
  const aiNearLimit =
    !aiExhausted &&
    calculateUsagePercent(billing.usage.aiGenerationsUsed, billing.usage.monthlyAiGenerations) >= 90;

  const statusBadgeVariant =
    billing.subscription.status === 'active'
      ? 'success'
      : billing.subscription.status === 'trialing' && !billing.subscription.isTrialExpired
        ? 'brand'
        : billing.subscription.status === 'past_due'
          ? 'warning'
          : 'danger';

  const meters = [
    {
      label: `AI Generations (${billing.usage.periodYm})`,
      used: billing.usage.aiGenerationsUsed,
      limit: billing.usage.monthlyAiGenerations,
      unit: 'runs',
      subtext: 'Monthly allowance resets on the 1st; rollover bonus credits kick in automatically after.',
      showBonus: true,
    },
    {
      label: 'Active Students',
      used: billing.usage.studentsUsed,
      limit: billing.usage.maxStudents,
      unit: 'seats',
      subtext: 'Enrolled learner accounts in organization',
      showBonus: false,
    },
    {
      label: 'Teachers & Staff',
      used: billing.usage.teachersUsed,
      limit: billing.usage.maxTeachers,
      unit: 'seats',
      subtext: 'Admins and instructors creating quizzes',
      showBonus: false,
    },
  ];

  const topUpPacks = billing.topUpPacks ?? [];
  const enterpriseMailto = `mailto:sales@inquizia.ai?subject=${encodeURIComponent(
    `Enterprise / Custom Quota Request — ${billing.organizationName}`,
  )}&body=${encodeURIComponent(
    `Hi Inquizia AI team,\n\nWe would like to request custom AI generation and student seat limits for ${billing.organizationName}.\n\nCurrent Plan: ${billing.plan.name}\nEstimated Monthly AI Runs Needed: \nEstimated Student Count: \n`,
  )}`;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>Billing, Plans & Quotas</h1>
            <Badge variant={billing.paymentMode === 'razorpay' ? 'success' : 'neutral'} size="sm">
              {billing.paymentMode === 'razorpay' ? 'Razorpay Live' : 'Razorpay Sandbox Mode'}
            </Badge>
            {billing.subscription.hasCustomLimits && (
              <Badge variant="brand" size="sm">
                Custom Enterprise Limits
              </Badge>
            )}
          </div>
          <p className={styles.subtitle}>
            Manage {billing.organizationName}&apos;s subscription, AI credit top-ups, and seat capacity.
          </p>
        </div>

        <div className={styles.headerMeta}>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Refresh Usage
          </Button>
        </div>
      </header>

      {banner && (
        <Alert variant={banner.variant} onClose={() => setBanner(null)}>
          {banner.text}
        </Alert>
      )}

      {billing.subscription.isTrialExpired && (
        <Alert variant="danger">
          Your 14-day Free Trial has ended. Upgrade to a paid plan below to resume AI question generation and new student onboarding.
        </Alert>
      )}

      {aiExhausted && (
        <Alert variant="warning">
          <strong>Monthly AI generation quota reached.</strong> Manual quiz creation and live student exams continue uninterrupted. Grab an instant{' '}
          <a href="#ai-topup-packs" style={{ fontWeight: 700, textDecoration: 'underline', color: 'inherit' }}>
            AI Credit Top-Up Pack
          </a>{' '}
          below to resume AI generation immediately.
        </Alert>
      )}

      {aiNearLimit && (
        <Alert variant="warning">
          You have used {billing.usage.aiGenerationsUsed} of {billing.usage.monthlyAiGenerations} monthly AI runs. Add a rollover{' '}
          <a href="#ai-topup-packs" style={{ fontWeight: 700, textDecoration: 'underline', color: 'inherit' }}>
            AI Credit Top-Up Pack
          </a>{' '}
          anytime so teachers never hit a block mid-week.
        </Alert>
      )}

      {/* Current Subscription Summary */}
      <section className={styles.statusBanner} aria-label="Current Subscription">
        <div className={styles.statusLeft}>
          <span className={styles.statusLabel}>Current Subscription</span>
          <div className={styles.statusPlanRow}>
            <span className={styles.statusPlanName}>{billing.plan.name}</span>
            <span className={styles.statusPrice}>
              {billing.plan.code === 'custom'
                ? 'Custom Contract'
                : `${formatInrFromPaise(billing.plan.priceInrPaise)} / month`}
            </span>
            <Badge variant={statusBadgeVariant} size="sm">
              {formatBillingStatusLabel(
                billing.subscription.status,
                billing.subscription.isTrialExpired,
              )}
            </Badge>
            {bonusAiCredits > 0 && (
              <Badge variant="success" size="sm">
                +{bonusAiCredits.toLocaleString('en-IN')} Bonus AI Credits
              </Badge>
            )}
          </div>
          <p className={styles.statusDetails}>
            {billing.subscription.status === 'trialing' && trialDaysLeft !== null
              ? `${trialDaysLeft} day${trialDaysLeft === 1 ? '' : 's'} remaining in Free Trial${
                  billing.subscription.trialEndsAt
                    ? ` (ends ${formatDate(billing.subscription.trialEndsAt)})`
                    : ''
                }.`
              : billing.subscription.currentPeriodEnd
                ? `Current billing cycle runs until ${formatDate(billing.subscription.currentPeriodEnd)}.`
                : 'Active workspace subscription.'}
          </p>
        </div>

        {canManageBilling && billing.subscription.status === 'active' && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleCancelSubscription}
            isLoading={cancelMutation.isPending}
          >
            Cancel Subscription
          </Button>
        )}
      </section>

      {/* Live Usage Meters */}
      <section className={styles.usageGrid} aria-label="Monthly Quotas and Seat Capacity">
        {meters.map((m) => {
          const pct = calculateUsagePercent(m.used, m.limit);
          const tone = getUsageTone(m.used, m.limit);
          const fillClass =
            tone === 'danger'
              ? styles.meterFillDanger
              : tone === 'warning'
                ? styles.meterFillWarning
                : styles.meterFillNormal;

          return (
            <div key={m.label} className={styles.usageCard}>
              <div className={styles.usageCardTop}>
                <span className={styles.usageLabel}>{m.label}</span>
                <span className={styles.usagePct}>{pct}%</span>
              </div>
              <div className={styles.usageFigure}>
                {m.used.toLocaleString('en-IN')}{' '}
                <span className={styles.usageLimit}>
                  / {m.limit.toLocaleString('en-IN')} {m.unit}
                </span>
              </div>
              <div className={styles.meterTrack}>
                <div className={fillClass} style={{ width: `${pct}%` }} />
              </div>
              <span className={styles.usageSubtext}>{m.subtext}</span>
              {m.showBonus && (
                <div className={styles.bonusRow}>
                  <span>Rollover Bonus Credits</span>
                  <span className={styles.bonusValue}>
                    {bonusAiCredits.toLocaleString('en-IN')} runs
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Instant AI Credit Top-Up Packs */}
      {topUpPacks.length > 0 && (
        <section
          id="ai-topup-packs"
          style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
          aria-labelledby="topup-section-title"
        >
          <div className={styles.sectionHeader}>
            <div>
              <h2 id="topup-section-title" className={styles.sectionTitle}>
                AI Credit Top-Up Packs (One-Time UPI / Card)
              </h2>
              <p className={styles.sectionSubtitle}>
                Need extra runs during exam season? Rollover credits kick in automatically once your monthly plan runs finish and never expire.
              </p>
            </div>
            <Badge variant="neutral" size="sm">
              Rollover Balance: {bonusAiCredits.toLocaleString('en-IN')} runs
            </Badge>
          </div>

          <div className={styles.topUpGrid}>
            {topUpPacks.map((pack) => {
              const ratePerRun = (pack.priceInrPaise / 100 / pack.credits).toFixed(2);
              return (
                <div key={pack.code} className={styles.topUpCard}>
                  <div className={styles.topUpHeader}>
                    <h3 className={styles.topUpTitle}>{pack.name}</h3>
                    {pack.badge && (
                      <Badge variant="brand" size="sm">
                        {pack.badge}
                      </Badge>
                    )}
                  </div>

                  <div className={styles.planPriceRow}>
                    <span className={styles.planPrice}>
                      {formatInrFromPaise(pack.priceInrPaise)}
                    </span>
                    <span className={styles.planInterval}>one-time</span>
                  </div>

                  <span className={styles.topUpRate}>₹{ratePerRun} per AI generation run</span>
                  <p className={styles.planDesc}>{pack.description}</p>

                  <Button
                    variant="outline"
                    disabled={!canManageBilling || Boolean(activePackLoading)}
                    isLoading={activePackLoading === pack.code}
                    onClick={() => void handleBuyTopUp(pack.code)}
                  >
                    Buy {pack.name}
                  </Button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Plan Catalog */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div className={styles.sectionHeader}>
          <div>
            <h2 className={styles.sectionTitle}>Plans & Pricing (INR)</h2>
            <p className={styles.sectionSubtitle}>
              Pay securely via UPI, NetBanking, or Cards with Razorpay Subscriptions.
            </p>
          </div>
          {!canManageBilling && (
            <Badge variant="neutral" size="sm">
              Contact your Organization Admin to upgrade
            </Badge>
          )}
        </div>

        <div className={styles.plansGrid}>
          {billing.availablePlans
            .filter((p) => p.code !== 'custom')
            .map((plan) => {
            const isCurrent =
              plan.code === billing.plan.code &&
              billing.subscription.status !== 'cancelled' &&
              !billing.subscription.isTrialExpired;

            return (
              <div
                key={plan.id}
                className={`${styles.planCard} ${isCurrent ? styles.planCardActive : ''}`}
              >
                <div className={styles.planTop}>
                  <h3 className={styles.planName}>{plan.name}</h3>
                  {isCurrent && (
                    <Badge variant="brand" size="sm">
                      Current
                    </Badge>
                  )}
                </div>

                <div className={styles.planPriceRow}>
                  <span className={styles.planPrice}>
                    {formatInrFromPaise(plan.priceInrPaise)}
                  </span>
                  <span className={styles.planInterval}>
                    {plan.priceInrPaise === 0 ? '/ 14 days' : '/ month'}
                  </span>
                </div>

                <p className={styles.planDesc}>{plan.description || ''}</p>

                <ul className={styles.quotaList}>
                  <li className={styles.quotaItem}>
                    <span>Students</span>
                    <strong>Up to {plan.maxStudents.toLocaleString('en-IN')}</strong>
                  </li>
                  <li className={styles.quotaItem}>
                    <span>Teachers</span>
                    <strong>Up to {plan.maxTeachers}</strong>
                  </li>
                  <li className={styles.quotaItem}>
                    <span>AI Generations</span>
                    <strong>{plan.monthlyAiGenerations} / mo</strong>
                  </li>
                  <li className={styles.quotaItem}>
                    <span>Anti-Cheat Proctoring</span>
                    <strong>{plan.features?.strictProctoring ? 'Included' : 'Basic'}</strong>
                  </li>
                </ul>

                {plan.priceInrPaise === 0 ? (
                  <Button variant="outline" disabled>
                    {isCurrent ? 'Active Trial' : 'Starter Pilot'}
                  </Button>
                ) : (
                  <Button
                    variant={isCurrent ? 'outline' : 'primary'}
                    disabled={isCurrent || !canManageBilling || Boolean(activePlanLoading)}
                    isLoading={activePlanLoading === plan.code}
                    onClick={() => void handleUpgrade(plan.code)}
                  >
                    {isCurrent ? 'Current Plan' : `Upgrade to ${plan.name}`}
                  </Button>
                )}
              </div>
            );
          })}
        </div>

        {/* Custom / Enterprise High-Volume CTA */}
        <div className={styles.enterpriseBanner}>
          <div>
            <h3 className={styles.enterpriseTitle}>
              Running a Multi-Branch Coaching Chain or Need 2,000+ Students / 600+ Monthly AI Runs?
            </h3>
            <p className={styles.enterpriseText}>
              We configure custom monthly AI quotas, high-volume student capacities, dedicated WhatsApp Cloud API delivery, and annual NEFT/UPI invoicing tailored to your institute.
            </p>
          </div>
          <a href={enterpriseMailto} className={styles.enterpriseLink}>
            Request Custom Enterprise Plan
          </a>
        </div>
      </section>

      {/* Recent Billing Events */}
      <section className={styles.eventsCard} aria-labelledby="billing-events-title">
        <div className={styles.eventsHeader}>
          <h2 id="billing-events-title" className={styles.sectionTitle}>
            Billing Activity & Webhook Log
          </h2>
          <p className={styles.sectionSubtitle}>
            Verified Razorpay events, top-ups, and plan changes for {billing.organizationName}
          </p>
        </div>
        {billing.recentEvents.length === 0 ? (
          <p className={styles.emptyEvents}>
            No billing events recorded yet. Upgrades, top-up packs, and renewals will appear here.
          </p>
        ) : (
          <table className={styles.eventsTable}>
            <thead>
              <tr>
                <th>Event</th>
                <th>Reference</th>
                <th>Processed At</th>
              </tr>
            </thead>
            <tbody>
              {billing.recentEvents.map((ev) => (
                <tr key={ev.id}>
                  <td>
                    <Badge variant="neutral" size="sm">
                      {ev.eventType}
                    </Badge>
                  </td>
                  <td className={styles.mono}>{ev.eventId}</td>
                  <td>{formatDate(ev.processedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Sandbox Plan Activation Modal */}
      <Modal
        isOpen={Boolean(sandboxCheckout)}
        onClose={() => setSandboxCheckout(null)}
        title="Sandbox Test Subscription"
        description="Razorpay live keys are not configured in the server environment yet."
        size="md"
      >
        {sandboxCheckout && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Alert variant="warning">
              {sandboxCheckout.message ||
                'Add RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_PLAN_*_ID in apps/api/.env for live UPI & Card checkout.'}
            </Alert>
            <div
              style={{
                padding: '14px',
                borderRadius: '8px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-bg-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                fontSize: '0.875rem',
              }}
            >
              <div>
                <strong>Plan:</strong> {sandboxCheckout.planName} (
                {formatInrFromPaise(sandboxCheckout.amountInrPaise)} / month)
              </div>
              <div>
                <strong>Organization:</strong> {sandboxCheckout.organizationName}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <Button variant="ghost" onClick={() => setSandboxCheckout(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                isLoading={verifyMutation.isPending}
                onClick={handleConfirmSandboxActivation}
              >
                Activate Sandbox Plan
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Sandbox Top-Up Confirmation Modal */}
      <Modal
        isOpen={Boolean(sandboxTopUp)}
        onClose={() => setSandboxTopUp(null)}
        title="Sandbox AI Credit Top-Up"
        description="Confirm sandbox credit top-up while Razorpay live keys are not configured."
        size="md"
      >
        {sandboxTopUp && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Alert variant="warning">
              {sandboxTopUp.message ||
                'Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in apps/api/.env for live UPI/Card top-ups.'}
            </Alert>
            <div
              style={{
                padding: '14px',
                borderRadius: '8px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-bg-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                fontSize: '0.875rem',
              }}
            >
              <div>
                <strong>Pack:</strong> {sandboxTopUp.packName} (
                {formatInrFromPaise(sandboxTopUp.amountInrPaise)})
              </div>
              <div>
                <strong>Rollover Credits to Add:</strong> +{sandboxTopUp.credits} AI runs
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <Button variant="ghost" onClick={() => setSandboxTopUp(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                isLoading={verifyTopUpMutation.isPending}
                onClick={handleConfirmSandboxTopUp}
              >
                Credit +{sandboxTopUp.credits} Runs (Sandbox)
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default OrganizationBillingPage;
