import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import {
  useAdminOverridePlan,
  useBillingPlans,
  useOrganizationBilling,
} from '@/features/billing/hooks/use-billing';
import type { SubscriptionStatus } from '@/features/billing/types/billing.types';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { Alert } from '@/components/feedback/Alert';
import { Badge } from '@/components/ui/Badge/Badge';
import { Button } from '@/components/ui/Button/Button';
import { Input } from '@/components/ui/Input/Input';
import {
  calculateUsagePercent,
  formatBillingStatusLabel,
  formatInrFromPaise,
  getDaysRemaining,
  getUsageTone,
} from '@/lib/utils/billing';
import { formatDate } from '@/lib/utils/formatters';
import styles from './AdminOrganizationPlanPage.module.css';

const FALLBACK_PLANS = [
  {
    code: 'free_trial',
    name: 'Free Trial',
    priceInrPaise: 0,
    maxStudents: 30,
    maxTeachers: 2,
    monthlyAiGenerations: 10,
  },
  {
    code: 'starter',
    name: 'Starter',
    priceInrPaise: 149900,
    maxStudents: 150,
    maxTeachers: 5,
    monthlyAiGenerations: 50,
  },
  {
    code: 'institute',
    name: 'Institute',
    priceInrPaise: 399900,
    maxStudents: 600,
    maxTeachers: 20,
    monthlyAiGenerations: 200,
  },
  {
    code: 'pro',
    name: 'Pro Academy',
    priceInrPaise: 799900,
    maxStudents: 2000,
    maxTeachers: 60,
    monthlyAiGenerations: 600,
  },
  {
    code: 'custom',
    name: 'Custom / Enterprise',
    priceInrPaise: 0,
    maxStudents: 5000,
    maxTeachers: 150,
    monthlyAiGenerations: 2000,
  },
];

export default function AdminOrganizationPlanPage() {
  const { organizationId = '' } = useParams<{ organizationId: string }>();

  const {
    data: billing,
    isLoading: isBillingLoading,
    error: billingError,
    refetch,
  } = useOrganizationBilling(organizationId);
  const { data: fetchedPlans = [] } = useBillingPlans();
  const overrideMutation = useAdminOverridePlan();

  const plans = useMemo(() => {
    const base = fetchedPlans.length > 0 ? fetchedPlans : FALLBACK_PLANS;
    if (base.some((p) => p.code === 'custom')) return base;
    return [
      ...base,
      {
        code: 'custom',
        name: 'Custom / Enterprise',
        priceInrPaise: 0,
        maxStudents: 5000,
        maxTeachers: 150,
        monthlyAiGenerations: 2000,
      },
    ];
  }, [fetchedPlans]);

  const [planCode, setPlanCode] = useState('institute');
  const [status, setStatus] = useState<SubscriptionStatus>('active');
  const [durationDays, setDurationDays] = useState('30');
  const [customAiLimit, setCustomAiLimit] = useState('');
  const [customStudentLimit, setCustomStudentLimit] = useState('');
  const [customTeacherLimit, setCustomTeacherLimit] = useState('');
  const [grantBonusCredits, setGrantBonusCredits] = useState('');
  const [reason, setReason] = useState('');
  const [hasHydrated, setHasHydrated] = useState(false);

  const [banner, setBanner] = useState<{
    variant: 'success' | 'danger';
    text: string;
  } | null>(null);

  const customPlanDefaults = useMemo(() => {
    const found = plans.find((p) => p.code === 'custom');
    return {
      maxStudents: found?.maxStudents ?? 5000,
      maxTeachers: found?.maxTeachers ?? 150,
      monthlyAiGenerations: found?.monthlyAiGenerations ?? 2000,
    };
  }, [plans]);

  const isCustomPlan = planCode === 'custom';

  // Hydrate form from current organization subscription once loaded
  useEffect(() => {
    if (!billing || hasHydrated) return;
    setPlanCode(billing.plan.code);
    setStatus(billing.subscription.status);
    const remaining = getDaysRemaining(billing.subscription.currentPeriodEnd);
    if (remaining !== null && remaining >= 1 && remaining <= 365) {
      setDurationDays(String(remaining));
    } else {
      setDurationDays(billing.plan.code === 'custom' ? '365' : '30');
    }

    if (billing.plan.code === 'custom') {
      setCustomAiLimit(
        String(
          billing.subscription.customLimits?.monthlyAiGenerations ??
            billing.plan.monthlyAiGenerations ??
            customPlanDefaults.monthlyAiGenerations,
        ),
      );
      setCustomStudentLimit(
        String(
          billing.subscription.customLimits?.maxStudents ??
            billing.plan.maxStudents ??
            customPlanDefaults.maxStudents,
        ),
      );
      setCustomTeacherLimit(
        String(
          billing.subscription.customLimits?.maxTeachers ??
            billing.plan.maxTeachers ??
            customPlanDefaults.maxTeachers,
        ),
      );
    } else {
      setCustomAiLimit('');
      setCustomStudentLimit('');
      setCustomTeacherLimit('');
    }
    setHasHydrated(true);
  }, [billing, hasHydrated, customPlanDefaults]);

  useEffect(() => {
    setHasHydrated(false);
  }, [organizationId]);

  if (isBillingLoading) {
    return <LoadingSpinner message="Loading organization plan and usage..." />;
  }

  if (billingError || !billing) {
    return (
      <div className={styles.page}>
        <Alert variant="danger">
          {billingError instanceof Error
            ? billingError.message
            : 'Unable to load organization billing details.'}
        </Alert>
        <div>
          <Link to="/admin/organizations">
            <Button variant="outline">Back to Organizations</Button>
          </Link>
        </div>
      </div>
    );
  }

  const selectedPlanObj =
    plans.find((p) => p.code === planCode) ?? plans[0];

  const handleSelectPlan = (nextCode: string) => {
    setPlanCode(nextCode);
    if (nextCode === 'custom') {
      setDurationDays('365');
      setStatus('active');
      // Fill actual editable default values when Custom / Enterprise is selected
      setCustomStudentLimit(
        String(
          billing.plan.code === 'custom'
            ? (billing.subscription.customLimits?.maxStudents ?? customPlanDefaults.maxStudents)
            : customPlanDefaults.maxStudents,
        ),
      );
      setCustomTeacherLimit(
        String(
          billing.plan.code === 'custom'
            ? (billing.subscription.customLimits?.maxTeachers ?? customPlanDefaults.maxTeachers)
            : customPlanDefaults.maxTeachers,
        ),
      );
      setCustomAiLimit(
        String(
          billing.plan.code === 'custom'
            ? (billing.subscription.customLimits?.monthlyAiGenerations ??
                customPlanDefaults.monthlyAiGenerations)
            : customPlanDefaults.monthlyAiGenerations,
        ),
      );
    } else {
      // Reset custom quota inputs whenever any standard plan is selected
      setCustomStudentLimit('');
      setCustomTeacherLimit('');
      setCustomAiLimit('');
      if (nextCode === 'free_trial') {
        setDurationDays('14');
        setStatus('trialing');
      } else {
        if (durationDays === '14' || durationDays === '365') {
          setDurationDays('30');
        }
        setStatus('active');
      }
    }
  };

  const handleResetCustomDefaults = () => {
    setCustomStudentLimit(String(customPlanDefaults.maxStudents));
    setCustomTeacherLimit(String(customPlanDefaults.maxTeachers));
    setCustomAiLimit(String(customPlanDefaults.monthlyAiGenerations));
  };

  const parseRequiredInt = (
    raw: string,
    label: string,
    min: number,
    max: number,
  ): number => {
    const trimmed = raw.trim();
    const n = Number(trimmed);
    if (!trimmed || !Number.isInteger(n) || n < min || n > max) {
      throw new Error(
        `${label} must be a whole number between ${min} and ${max.toLocaleString('en-IN')}.`,
      );
    }
    return n;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const parsedDays = Number(durationDays);
    if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 365) {
      setBanner({
        variant: 'danger',
        text: 'Contract duration must be between 1 and 365 days.',
      });
      return;
    }

    let parsedAi: number | null = null;
    let parsedStudents: number | null = null;
    let parsedTeachers: number | null = null;
    let parsedBonus: number | undefined;

    try {
      if (isCustomPlan) {
        parsedAi = parseRequiredInt(customAiLimit, 'Custom Monthly AI Runs', 1, 100000);
        parsedStudents = parseRequiredInt(customStudentLimit, 'Custom Max Students', 1, 500000);
        parsedTeachers = parseRequiredInt(customTeacherLimit, 'Custom Max Teachers', 1, 10000);
      }
      if (grantBonusCredits.trim()) {
        const b = Number(grantBonusCredits.trim());
        if (!Number.isInteger(b) || b < 0 || b > 100000) {
          throw new Error('Grant Bonus AI Runs must be between 0 and 100,000.');
        }
        parsedBonus = b;
      }
    } catch (err) {
      setBanner({
        variant: 'danger',
        text: err instanceof Error ? err.message : 'Invalid quota value.',
      });
      return;
    }

    overrideMutation.mutate(
      {
        organizationId,
        data: {
          planCode,
          status,
          durationDays: parsedDays,
          customMonthlyAiGenerations: parsedAi,
          customMaxStudents: parsedStudents,
          customMaxTeachers: parsedTeachers,
          grantBonusAiCredits: parsedBonus,
          reason: reason.trim() || undefined,
        },
      },
      {
        onSuccess: (res) => {
          setGrantBonusCredits('');
          setReason('');
          const limitsText = res.effectiveLimits
            ? ` — Limits: ${res.effectiveLimits.maxStudents.toLocaleString('en-IN')} students, ${res.effectiveLimits.maxTeachers} teachers, ${res.effectiveLimits.monthlyAiGenerations.toLocaleString('en-IN')} AI runs/mo`
            : '';
          setBanner({
            variant: 'success',
            text: `Updated ${res.organizationName} to "${res.planName}" (${res.status})${limitsText}${
              parsedBonus ? ` (+${parsedBonus} rollover runs granted)` : ''
            }.`,
          });
          void refetch();
        },
        onError: (err) => {
          setBanner({
            variant: 'danger',
            text: err instanceof Error ? err.message : 'Failed to update organization plan.',
          });
        },
      },
    );
  };

  const bonusBalance = billing.usage.bonusAiCredits ?? billing.subscription.bonusAiCredits ?? 0;
  const effectivePreviewStudents =
    isCustomPlan && customStudentLimit.trim()
      ? Number(customStudentLimit) || selectedPlanObj.maxStudents
      : selectedPlanObj.maxStudents;
  const effectivePreviewTeachers =
    isCustomPlan && customTeacherLimit.trim()
      ? Number(customTeacherLimit) || selectedPlanObj.maxTeachers
      : selectedPlanObj.maxTeachers;
  const effectivePreviewAi =
    isCustomPlan && customAiLimit.trim()
      ? Number(customAiLimit) || selectedPlanObj.monthlyAiGenerations
      : selectedPlanObj.monthlyAiGenerations;
  const previewBonus = bonusBalance + (Number(grantBonusCredits) > 0 ? Number(grantBonusCredits) : 0);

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
      meta: `Rollover bonus balance: ${bonusBalance.toLocaleString('en-IN')} runs`,
    },
    {
      label: 'Active Students',
      used: billing.usage.studentsUsed,
      limit: billing.usage.maxStudents,
      unit: 'seats',
      meta: 'Enrolled students across all classrooms',
    },
    {
      label: 'Teachers & Staff',
      used: billing.usage.teachersUsed,
      limit: billing.usage.maxTeachers,
      unit: 'seats',
      meta: 'Organization admins and instructors',
    },
  ];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <nav className={styles.breadcrumbRow} aria-label="Breadcrumb">
            <Link to="/admin/organizations" className={styles.breadcrumbLink}>
              Organizations
            </Link>
            <span>/</span>
            <Link
              to={`/admin/organizations/${organizationId}`}
              className={styles.breadcrumbLink}
            >
              {billing.organizationName}
            </Link>
            <span>/</span>
            <span>Plan & Quotas</span>
          </nav>

          <div className={styles.titleRow}>
            <h1 className={styles.title}>{billing.organizationName} — Plan & Quotas</h1>
            <Badge variant={statusBadgeVariant} size="sm">
              {formatBillingStatusLabel(
                billing.subscription.status,
                billing.subscription.isTrialExpired,
              )}
            </Badge>
            {billing.subscription.hasCustomLimits && (
              <Badge variant="brand" size="sm">
                Custom Enterprise Limits
              </Badge>
            )}
          </div>
          <p className={styles.subtitle}>
            Current plan: <strong>{billing.plan.name}</strong>
            {billing.plan.code === 'custom'
              ? ' (Custom Contract)'
              : ` (${formatInrFromPaise(billing.plan.priceInrPaise)} / month)`}
            {billing.subscription.currentPeriodEnd
              ? ` · Current period ends ${formatDate(billing.subscription.currentPeriodEnd)}`
              : ''}
          </p>
        </div>

        <div className={styles.headerActions}>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Refresh
          </Button>
          <Link to={`/admin/organizations/${organizationId}`}>
            <Button variant="outline" size="sm">
              Organization Details
            </Button>
          </Link>
        </div>
      </header>

      {banner && (
        <Alert variant={banner.variant} onClose={() => setBanner(null)}>
          {banner.text}
        </Alert>
      )}

      {/* Live Usage Meters */}
      <section className={styles.usageGrid} aria-label="Organization Current Usage">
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
              <div className={styles.usageTop}>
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
              <span className={styles.usageMeta}>{m.meta}</span>
            </div>
          );
        })}
      </section>

      {/* Full Plan & Quota Editor Form */}
      <form onSubmit={handleSubmit} className={styles.editorCard}>
        <div>
          <h2 className={styles.sectionTitle}>Edit Subscription Plan & Quotas</h2>
          <p className={styles.sectionDesc}>
            Choose a standard tier or select Custom / Enterprise to tailor student seats, teacher seats, monthly AI runs, contract length, and rollover bonus credits.
          </p>
        </div>

        {/* Visual Plan Cards */}
        <div className={styles.planSelectorGrid} role="radiogroup" aria-label="Select Subscription Plan">
          {plans.map((p) => {
            const isSelected = p.code === planCode;
            const isCurrentActive = p.code === billing.plan.code;
            return (
              <button
                key={p.code}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleSelectPlan(p.code)}
                className={`${styles.planOptionCard} ${
                  isSelected ? styles.planOptionSelected : ''
                }`}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                  <span className={styles.planOptionName}>{p.name}</span>
                  {isCurrentActive && (
                    <Badge variant="neutral" size="sm">
                      Live
                    </Badge>
                  )}
                </div>
                <span className={styles.planOptionPrice}>
                  {p.code === 'custom'
                    ? 'Custom Pricing'
                    : p.priceInrPaise === 0
                      ? 'Free (14d)'
                      : `${formatInrFromPaise(p.priceInrPaise)} / mo`}
                </span>
                <ul className={styles.planOptionSpecs}>
                  <li>{p.maxStudents.toLocaleString('en-IN')} students</li>
                  <li>{p.maxTeachers} teachers</li>
                  <li>{p.monthlyAiGenerations.toLocaleString('en-IN')} AI runs / mo</li>
                </ul>
              </button>
            );
          })}
        </div>

        {/* Status & Duration */}
        <div className={styles.formGridTwo}>
          <div className={styles.fieldGroup}>
            <label htmlFor="admin-plan-status" className={styles.fieldLabel}>
              Subscription Status
            </label>
            <select
              id="admin-plan-status"
              className={styles.selectInput}
              value={status}
              onChange={(e) => setStatus(e.target.value as SubscriptionStatus)}
              disabled={overrideMutation.isPending}
            >
              <option value="active">Active</option>
              <option value="trialing">Trialing</option>
              <option value="past_due">Past Due</option>
              <option value="halted">Halted</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div className={styles.fieldGroup}>
            <Input
              label="Contract Duration (days, 1–365)"
              id="admin-plan-duration"
              type="number"
              min={1}
              max={365}
              value={durationDays}
              onChange={(e) => setDurationDays(e.target.value)}
              disabled={overrideMutation.isPending}
            />
            <div className={styles.chipRow}>
              {[
                { label: '14d', value: '14' },
                { label: '30d', value: '30' },
                { label: '90d', value: '90' },
                { label: '180d', value: '180' },
                { label: '365d (Annual)', value: '365' },
              ].map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setDurationDays(preset.value)}
                  className={`${styles.chipBtn} ${
                    durationDays === preset.value ? styles.chipBtnActive : ''
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Custom Quotas Panel */}
        <div
          className={`${styles.overridesPanel} ${
            isCustomPlan ? styles.overridesPanelHighlight : ''
          }`}
          style={!isCustomPlan ? { opacity: 0.65 } : undefined}
        >
          <div className={styles.overridesHeader}>
            <span className={styles.overridesTitle}>
              {isCustomPlan
                ? 'Custom / Enterprise Quotas (Pre-filled with defaults — edit as needed)'
                : `Custom Quotas (Select "Custom / Enterprise" plan above to edit)`}
            </span>
            {isCustomPlan && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetCustomDefaults}
                disabled={overrideMutation.isPending}
              >
                Reset to Defaults
              </Button>
            )}
          </div>

          <div className={styles.formGridThree}>
            <Input
              label="Custom Max Students"
              id="admin-custom-students"
              type="number"
              min={1}
              max={500000}
              placeholder={isCustomPlan ? '' : `${selectedPlanObj.maxStudents.toLocaleString('en-IN')} (${selectedPlanObj.name})`}
              value={customStudentLimit}
              onChange={(e) => setCustomStudentLimit(e.target.value)}
              disabled={overrideMutation.isPending || !isCustomPlan}
              required={isCustomPlan}
            />

            <Input
              label="Custom Max Teachers"
              id="admin-custom-teachers"
              type="number"
              min={1}
              max={10000}
              placeholder={isCustomPlan ? '' : `${selectedPlanObj.maxTeachers} (${selectedPlanObj.name})`}
              value={customTeacherLimit}
              onChange={(e) => setCustomTeacherLimit(e.target.value)}
              disabled={overrideMutation.isPending || !isCustomPlan}
              required={isCustomPlan}
            />

            <Input
              label="Custom Monthly AI Runs"
              id="admin-custom-ai"
              type="number"
              min={1}
              max={100000}
              placeholder={isCustomPlan ? '' : `${selectedPlanObj.monthlyAiGenerations.toLocaleString('en-IN')} (${selectedPlanObj.name})`}
              value={customAiLimit}
              onChange={(e) => setCustomAiLimit(e.target.value)}
              disabled={overrideMutation.isPending || !isCustomPlan}
              required={isCustomPlan}
            />
          </div>
        </div>

        {/* Rollover Bonus AI Credits & Audit Note */}
        <div className={styles.formGridTwo}>
          <div className={styles.fieldGroup}>
            <Input
              label={`Grant Additional Rollover AI Runs (Current Balance: ${bonusBalance.toLocaleString('en-IN')})`}
              id="admin-bonus-credits"
              type="number"
              min={0}
              max={100000}
              placeholder="0 (optional)"
              value={grantBonusCredits}
              onChange={(e) => setGrantBonusCredits(e.target.value)}
              disabled={overrideMutation.isPending}
            />
            <div className={styles.chipRow}>
              {['100', '300', '500', '1000'].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setGrantBonusCredits(amt)}
                  className={`${styles.chipBtn} ${
                    grantBonusCredits === amt ? styles.chipBtnActive : ''
                  }`}
                >
                  +{amt} runs
                </button>
              ))}
            </div>
          </div>

          <Input
            label="Audit Note / Payment Reference (Optional)"
            id="admin-audit-reason"
            type="text"
            placeholder="e.g. Annual NEFT UTR #123456 — Multi-branch deal"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={overrideMutation.isPending}
          />
        </div>

        {/* Effective Preview & Submit */}
        <div className={styles.previewBar}>
          <div className={styles.previewSummary}>
            Effective quotas after save:{' '}
            <strong>{effectivePreviewStudents.toLocaleString('en-IN')} students</strong> ·{' '}
            <strong>{effectivePreviewTeachers.toLocaleString('en-IN')} teachers</strong> ·{' '}
            <strong>{effectivePreviewAi.toLocaleString('en-IN')} AI runs/mo</strong> ·{' '}
            <strong>{previewBonus.toLocaleString('en-IN')} rollover runs</strong>
          </div>

          <Button
            type="submit"
            variant="primary"
            isLoading={overrideMutation.isPending}
          >
            Save Plan & Quotas
          </Button>
        </div>
      </form>

      {/* Billing Activity & Override Audit Log */}
      <section className={styles.eventsCard} aria-labelledby="admin-billing-events-title">
        <div className={styles.eventsHeader}>
          <h2 id="admin-billing-events-title" className={styles.sectionTitle}>
            Billing Activity & Admin Override Log
          </h2>
          <p className={styles.sectionDesc}>
            Recent Razorpay webhooks, top-ups, and Super Admin plan updates for {billing.organizationName}.
          </p>
        </div>

        {billing.recentEvents.length === 0 ? (
          <p className={styles.emptyEvents}>
            No billing events recorded for this organization yet.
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
    </div>
  );
}
