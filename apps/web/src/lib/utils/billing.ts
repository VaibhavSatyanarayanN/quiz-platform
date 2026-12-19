export type UsageTone = 'normal' | 'warning' | 'danger';

export function formatInrFromPaise(paise: number): string {
  const rupees = Math.round((Number(paise) || 0) / 100);
  if (rupees <= 0) return '₹0';
  return `₹${rupees.toLocaleString('en-IN')}`;
}

export function calculateUsagePercent(used: number, limit: number): number {
  if (!Number.isFinite(limit) || limit <= 0) return 0;
  const safeUsed = Math.max(0, Number(used) || 0);
  return Math.min(100, Math.round((safeUsed / limit) * 100));
}

export function getUsageTone(used: number, limit: number): UsageTone {
  const pct = calculateUsagePercent(used, limit);
  if (pct >= 95) return 'danger';
  if (pct >= 75) return 'warning';
  return 'normal';
}

export function formatBillingStatusLabel(status: string, isTrialExpired = false): string {
  if (status === 'trialing' && isTrialExpired) return 'Trial Expired';
  switch (status) {
    case 'trialing':
      return 'Free Trial';
    case 'active':
      return 'Active';
    case 'past_due':
      return 'Payment Pending';
    case 'halted':
      return 'Halted';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

export function getDaysRemaining(isoDate?: string | null, now: Date = new Date()): number | null {
  if (!isoDate) return null;
  const target = new Date(isoDate).getTime();
  if (Number.isNaN(target)) return null;
  const diffMs = target - now.getTime();
  return Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
}
