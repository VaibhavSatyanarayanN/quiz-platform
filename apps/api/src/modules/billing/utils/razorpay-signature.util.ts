import { createHmac, timingSafeEqual } from 'node:crypto';

export interface DefaultPlanSeed {
  code: string;
  name: string;
  description: string;
  priceInrPaise: number;
  billingInterval: 'monthly' | 'yearly';
  maxStudents: number;
  maxTeachers: number;
  monthlyAiGenerations: number;
  features: Record<string, boolean>;
  sortOrder: number;
}

export const DEFAULT_SUBSCRIPTION_PLANS: DefaultPlanSeed[] = [
  {
    code: 'free_trial',
    name: 'Free Trial',
    description: '14-day pilot for coaching batches and individual educators.',
    priceInrPaise: 0,
    billingInterval: 'monthly',
    maxStudents: 30,
    maxTeachers: 2,
    monthlyAiGenerations: 10,
    features: {
      negativeMarking: true,
      hindiRegionalAi: true,
      bulkCsvImport: true,
      whatsappLinks: true,
      strictProctoring: false,
      liveSessions: true,
    },
    sortOrder: 0,
  },
  {
    code: 'starter',
    name: 'Starter',
    description: 'Built for growing tuition centers and single-branch coaching institutes.',
    priceInrPaise: 149900,
    billingInterval: 'monthly',
    maxStudents: 150,
    maxTeachers: 5,
    monthlyAiGenerations: 50,
    features: {
      negativeMarking: true,
      hindiRegionalAi: true,
      bulkCsvImport: true,
      whatsappLinks: true,
      strictProctoring: true,
      liveSessions: true,
    },
    sortOrder: 1,
  },
  {
    code: 'institute',
    name: 'Institute',
    description: 'Full exam engine for JEE, NEET, SSC, and multi-batch academies.',
    priceInrPaise: 399900,
    billingInterval: 'monthly',
    maxStudents: 600,
    maxTeachers: 20,
    monthlyAiGenerations: 200,
    features: {
      negativeMarking: true,
      hindiRegionalAi: true,
      bulkCsvImport: true,
      whatsappLinks: true,
      strictProctoring: true,
      liveSessions: true,
      prioritySupport: true,
    },
    sortOrder: 2,
  },
  {
    code: 'pro',
    name: 'Pro Academy',
    description: 'High-volume capacity for schools, test-series brands, and multi-branch institutes.',
    priceInrPaise: 799900,
    billingInterval: 'monthly',
    maxStudents: 2000,
    maxTeachers: 60,
    monthlyAiGenerations: 600,
    features: {
      negativeMarking: true,
      hindiRegionalAi: true,
      bulkCsvImport: true,
      whatsappLinks: true,
      strictProctoring: true,
      liveSessions: true,
      prioritySupport: true,
      customBranding: true,
    },
    sortOrder: 3,
  },
  {
    code: 'custom',
    name: 'Custom / Enterprise',
    description: 'Tailored AI quotas, multi-branch student seats, and annual NEFT/UPI invoicing for large institutes.',
    priceInrPaise: 0,
    billingInterval: 'yearly',
    maxStudents: 5000,
    maxTeachers: 150,
    monthlyAiGenerations: 2000,
    features: {
      negativeMarking: true,
      hindiRegionalAi: true,
      bulkCsvImport: true,
      whatsappLinks: true,
      strictProctoring: true,
      liveSessions: true,
      prioritySupport: true,
      customBranding: true,
      customEnterprise: true,
    },
    sortOrder: 4,
  },
];

export interface AiCreditTopUpPack {
  code: 'pack_100' | 'pack_300' | 'pack_1000';
  name: string;
  description: string;
  credits: number;
  priceInrPaise: number;
  badge?: string;
}

export const AI_CREDIT_TOPUP_PACKS: AiCreditTopUpPack[] = [
  {
    code: 'pack_100',
    name: '+100 AI Runs',
    description: 'Ideal for a busy test week or sudden mock exam sprint.',
    credits: 100,
    priceInrPaise: 49900,
  },
  {
    code: 'pack_300',
    name: '+300 AI Runs',
    description: 'Best value for pre-board, JEE, and NEET seasonal spikes.',
    credits: 300,
    priceInrPaise: 119900,
    badge: 'Popular',
  },
  {
    code: 'pack_1000',
    name: '+1,000 AI Runs',
    description: 'Bulk question-bank generation reserve for multi-batch centers.',
    credits: 1000,
    priceInrPaise: 299900,
    badge: 'Best Rate',
  },
];

export function getCurrentPeriodYm(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function safeHexEquals(expectedHex: string, providedHex: string): boolean {
  if (!expectedHex || !providedHex) return false;
  const a = Buffer.from(expectedHex.trim().toLowerCase(), 'utf8');
  const b = Buffer.from(providedHex.trim().toLowerCase(), 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Verifies Razorpay Webhook HMAC-SHA256 signature against the exact raw HTTP body bytes.
 */
export function verifyRazorpayWebhookSignature(
  rawBody: Buffer | string,
  signature: string,
  webhookSecret: string,
): boolean {
  if (!signature || !webhookSecret) return false;
  const expected = createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  return safeHexEquals(expected, signature);
}

/**
 * Verifies Razorpay Subscription Checkout callback signature:
 * HMAC_SHA256("${razorpay_payment_id}|${razorpay_subscription_id}", key_secret)
 */
export function verifyRazorpayPaymentSignature(
  paymentId: string,
  subscriptionId: string,
  signature: string,
  keySecret: string,
): boolean {
  if (!paymentId || !subscriptionId || !signature || !keySecret) return false;
  const expected = createHmac('sha256', keySecret)
    .update(`${paymentId}|${subscriptionId}`)
    .digest('hex');
  return safeHexEquals(expected, signature);
}

/**
 * Verifies Razorpay One-Time Order Checkout callback signature:
 * HMAC_SHA256("${razorpay_order_id}|${razorpay_payment_id}", key_secret)
 */
export function verifyRazorpayOrderSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string,
): boolean {
  if (!orderId || !paymentId || !signature || !keySecret) return false;
  const expected = createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return safeHexEquals(expected, signature);
}
