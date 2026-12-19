import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateUsagePercent,
  formatBillingStatusLabel,
  formatInrFromPaise,
  getDaysRemaining,
  getUsageTone,
} from '../src/lib/utils/billing.ts';

test('formatInrFromPaise formats Indian rupee amounts cleanly', () => {
  assert.equal(formatInrFromPaise(0), '₹0');
  assert.equal(formatInrFromPaise(149900), '₹1,499');
  assert.equal(formatInrFromPaise(399900), '₹3,999');
  assert.equal(formatInrFromPaise(799900), '₹7,999');
  assert.equal(formatInrFromPaise(15000000), '₹1,50,000');
});

test('calculateUsagePercent and getUsageTone classify quota pressure accurately', () => {
  assert.equal(calculateUsagePercent(0, 50), 0);
  assert.equal(calculateUsagePercent(25, 50), 50);
  assert.equal(calculateUsagePercent(40, 50), 80);
  assert.equal(calculateUsagePercent(60, 50), 100);
  assert.equal(calculateUsagePercent(5, 0), 0);

  assert.equal(getUsageTone(20, 50), 'normal');
  assert.equal(getUsageTone(38, 50), 'warning');
  assert.equal(getUsageTone(48, 50), 'danger');
});

test('formatBillingStatusLabel maps subscription lifecycle states cleanly', () => {
  assert.equal(formatBillingStatusLabel('trialing', false), 'Free Trial');
  assert.equal(formatBillingStatusLabel('trialing', true), 'Trial Expired');
  assert.equal(formatBillingStatusLabel('active'), 'Active');
  assert.equal(formatBillingStatusLabel('past_due'), 'Payment Pending');
  assert.equal(formatBillingStatusLabel('halted'), 'Halted');
  assert.equal(formatBillingStatusLabel('cancelled'), 'Cancelled');
});

test('getDaysRemaining calculates remaining days safely without returning negatives', () => {
  const now = new Date('2026-12-19T00:00:00Z');
  assert.equal(getDaysRemaining('2026-12-29T00:00:00Z', now), 10);
  assert.equal(getDaysRemaining('2026-12-10T00:00:00Z', now), 0);
  assert.equal(getDaysRemaining(null, now), null);
});
