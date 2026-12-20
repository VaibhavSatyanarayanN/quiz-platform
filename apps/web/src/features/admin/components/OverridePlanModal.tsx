import React, { useState } from 'react';
import { useAdminOverridePlan, useBillingPlans } from '@/features/billing/hooks/use-billing';
import type { SubscriptionStatus } from '@/features/billing/types/billing.types';
import { Modal } from '@/components/ui/Modal/Modal';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { Alert } from '@/components/feedback/Alert';
import { formatInrFromPaise } from '@/lib/utils/billing';

interface OverridePlanModalProps {
  organization: { id: string; name: string } | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export const OverridePlanModal: React.FC<OverridePlanModalProps> = ({
  organization,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { data: plans = [] } = useBillingPlans();
  const overrideMutation = useAdminOverridePlan();

  const [planCode, setPlanCode] = useState('institute');
  const [status, setStatus] = useState<SubscriptionStatus>('active');
  const [durationDays, setDurationDays] = useState('30');
  const [customAiLimit, setCustomAiLimit] = useState('');
  const [customStudentLimit, setCustomStudentLimit] = useState('');
  const [customTeacherLimit, setCustomTeacherLimit] = useState('');
  const [grantBonusCredits, setGrantBonusCredits] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const isCustomPlan = planCode === 'custom';
  const customPlanDefaults = (() => {
    const found = plans.find((p) => p.code === 'custom');
    return {
      maxStudents: found?.maxStudents ?? 5000,
      maxTeachers: found?.maxTeachers ?? 150,
      monthlyAiGenerations: found?.monthlyAiGenerations ?? 2000,
    };
  })();

  if (!organization) return null;

  const parseRequiredPositiveInt = (val: string, fieldName: string): number => {
    const trimmed = val.trim();
    const n = Number(trimmed);
    if (!trimmed || !Number.isInteger(n) || n < 1) {
      throw new Error(`${fieldName} must be a positive whole number.`);
    }
    return n;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedDays = Number(durationDays);
    if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 365) {
      setError('Duration must be between 1 and 365 days.');
      return;
    }

    let parsedAi: number | null = null;
    let parsedStudents: number | null = null;
    let parsedTeachers: number | null = null;
    let parsedBonus: number | undefined;

    try {
      if (isCustomPlan) {
        parsedAi = parseRequiredPositiveInt(customAiLimit, 'Custom monthly AI limit');
        parsedStudents = parseRequiredPositiveInt(customStudentLimit, 'Custom max students');
        parsedTeachers = parseRequiredPositiveInt(customTeacherLimit, 'Custom max teachers');
      }
      if (grantBonusCredits.trim()) {
        const b = Number(grantBonusCredits.trim());
        if (!Number.isInteger(b) || b < 0 || b > 100000) {
          throw new Error('Grant bonus AI credits must be between 0 and 100,000.');
        }
        parsedBonus = b;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid quota value.');
      return;
    }

    overrideMutation.mutate(
      {
        organizationId: organization.id,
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
          setReason('');
          setCustomAiLimit('');
          setCustomStudentLimit('');
          setCustomTeacherLimit('');
          setGrantBonusCredits('');
          onClose();
          onSuccess?.(
            `Assigned "${res.planName}" (${res.status}) to "${res.organizationName}"${
              parsedBonus ? ` with +${parsedBonus} bonus AI runs` : ''
            }.`,
          );
        },
        onError: (err) => {
          setError(err instanceof Error ? err.message : 'Failed to override organization plan.');
        },
      },
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Assign Plan & Custom Quotas"
      description={`Manually assign a plan, grant bonus AI credits, or configure Enterprise limits for ${organization.name}.`}
      size="md"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {error && <Alert variant="danger">{error}</Alert>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label
            htmlFor="override-plan-code"
            style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}
          >
            Subscription Plan *
          </label>
          <select
            id="override-plan-code"
            value={planCode}
            onChange={(e) => {
              const nextCode = e.target.value;
              setPlanCode(nextCode);
              if (nextCode === 'custom') {
                setDurationDays('365');
                setCustomStudentLimit(String(customPlanDefaults.maxStudents));
                setCustomTeacherLimit(String(customPlanDefaults.maxTeachers));
                setCustomAiLimit(String(customPlanDefaults.monthlyAiGenerations));
              } else {
                setCustomStudentLimit('');
                setCustomTeacherLimit('');
                setCustomAiLimit('');
                if (nextCode === 'free_trial') {
                  setDurationDays('14');
                } else if (durationDays === '365' || durationDays === '14') {
                  setDurationDays('30');
                }
              }
            }}
            disabled={overrideMutation.isPending}
            style={{
              height: '40px',
              padding: '0 12px',
              borderRadius: '8px',
              border: '1px solid var(--color-border)',
              background: 'var(--color-surface)',
              color: 'var(--color-text-primary)',
              fontSize: '0.875rem',
            }}
          >
            {(() => {
              const basePlans =
                plans.length > 0
                  ? plans
                  : [
                      { code: 'free_trial', name: 'Free Trial', priceInrPaise: 0 },
                      { code: 'starter', name: 'Starter', priceInrPaise: 149900 },
                      { code: 'institute', name: 'Institute', priceInrPaise: 399900 },
                      { code: 'pro', name: 'Pro Academy', priceInrPaise: 799900 },
                    ];
              const list = basePlans.some((p) => p.code === 'custom')
                ? basePlans
                : [
                    ...basePlans,
                    { code: 'custom', name: 'Custom / Enterprise', priceInrPaise: 0 },
                  ];
              return list.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.code === 'custom'
                    ? `${p.name} (Custom Pricing & Limits)`
                    : `${p.name} (${formatInrFromPaise(p.priceInrPaise)} / mo)`}
                </option>
              ));
            })()}
          </select>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label
              htmlFor="override-plan-status"
              style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}
            >
              Subscription Status
            </label>
            <select
              id="override-plan-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as SubscriptionStatus)}
              disabled={overrideMutation.isPending}
              style={{
                height: '40px',
                padding: '0 12px',
                borderRadius: '8px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-surface)',
                color: 'var(--color-text-primary)',
                fontSize: '0.875rem',
              }}
            >
              <option value="active">Active</option>
              <option value="trialing">Trialing</option>
              <option value="past_due">Past Due</option>
              <option value="halted">Halted</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <Input
            label="Duration (days)"
            id="override-duration-days"
            type="number"
            min={1}
            max={365}
            value={durationDays}
            onChange={(e) => setDurationDays(e.target.value)}
            disabled={overrideMutation.isPending}
          />
        </div>

        <div
          style={{
            padding: '12px',
            borderRadius: '8px',
            border: isCustomPlan
              ? '1.5px solid var(--brand-600, #4f46e5)'
              : '1px solid var(--color-border)',
            background: 'var(--color-bg-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            opacity: isCustomPlan ? 1 : 0.7,
          }}
        >
          <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: isCustomPlan ? 'var(--brand-600, #4f46e5)' : 'var(--color-text-muted)' }}>
            {isCustomPlan
              ? 'Custom / Enterprise Quotas & Bonus Credits'
              : 'Bonus AI Credits (Select Custom / Enterprise above to edit custom quotas)'}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="Grant Bonus AI Runs"
              id="override-bonus-credits"
              type="number"
              min={0}
              max={100000}
              placeholder="e.g. 500"
              value={grantBonusCredits}
              onChange={(e) => setGrantBonusCredits(e.target.value)}
              disabled={overrideMutation.isPending}
            />

            <Input
              label="Custom Monthly AI Cap"
              id="override-custom-ai"
              type="number"
              min={1}
              max={100000}
              placeholder={isCustomPlan ? '' : 'Disabled for standard plans'}
              value={customAiLimit}
              onChange={(e) => setCustomAiLimit(e.target.value)}
              disabled={overrideMutation.isPending || !isCustomPlan}
              required={isCustomPlan}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="Custom Max Students"
              id="override-custom-students"
              type="number"
              min={1}
              max={500000}
              placeholder={isCustomPlan ? '' : 'Disabled for standard plans'}
              value={customStudentLimit}
              onChange={(e) => setCustomStudentLimit(e.target.value)}
              disabled={overrideMutation.isPending || !isCustomPlan}
              required={isCustomPlan}
            />

            <Input
              label="Custom Max Teachers"
              id="override-custom-teachers"
              type="number"
              min={1}
              max={10000}
              placeholder={isCustomPlan ? '' : 'Disabled for standard plans'}
              value={customTeacherLimit}
              onChange={(e) => setCustomTeacherLimit(e.target.value)}
              disabled={overrideMutation.isPending || !isCustomPlan}
              required={isCustomPlan}
            />
          </div>
        </div>

        <Input
          label="Audit Note (optional)"
          id="override-reason"
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Enterprise multi-branch NEFT renewal + 500 bonus runs"
          disabled={overrideMutation.isPending}
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
          <Button type="button" variant="ghost" onClick={onClose} disabled={overrideMutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={overrideMutation.isPending}>
            Apply Plan & Limits
          </Button>
        </div>
      </form>
    </Modal>
  );
};
