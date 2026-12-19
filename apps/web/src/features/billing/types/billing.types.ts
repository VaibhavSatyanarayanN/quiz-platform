export type SubscriptionStatus =
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'halted'
  | 'cancelled';

export type TopUpPackCode = 'pack_100' | 'pack_300' | 'pack_1000';

export interface SubscriptionPlanDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceInrPaise: number;
  billingInterval: 'monthly' | 'yearly';
  maxStudents: number;
  maxTeachers: number;
  monthlyAiGenerations: number;
  features: Record<string, boolean>;
}

export interface AiCreditTopUpPackDto {
  code: TopUpPackCode;
  name: string;
  description: string;
  credits: number;
  priceInrPaise: number;
  badge?: string;
}

export interface OrganizationBillingSummary {
  organizationId: string;
  organizationName: string;
  paymentMode: 'razorpay' | 'sandbox';
  subscription: {
    id: string;
    status: SubscriptionStatus;
    isTrialExpired: boolean;
    trialEndsAt: string | null;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    razorpaySubscriptionId: string | null;
    bonusAiCredits: number;
    hasCustomLimits?: boolean;
    customLimits?: {
      monthlyAiGenerations: number | null;
      maxStudents: number | null;
      maxTeachers: number | null;
    };
  };
  plan: SubscriptionPlanDto;
  usage: {
    periodYm: string;
    studentsUsed: number;
    maxStudents: number;
    teachersUsed: number;
    maxTeachers: number;
    aiGenerationsUsed: number;
    monthlyAiGenerations: number;
    bonusAiCredits: number;
    whatsappMessagesSent: number;
  };
  availablePlans: SubscriptionPlanDto[];
  topUpPacks: AiCreditTopUpPackDto[];
  recentEvents: Array<{
    id: string;
    eventId: string;
    eventType: string;
    processedAt: string;
  }>;
}

export interface CreateCheckoutResponse {
  mode: 'razorpay' | 'sandbox';
  keyId: string | null;
  subscriptionId: string;
  shortUrl: string | null;
  planCode: string;
  planName: string;
  amountInrPaise: number;
  currency: string;
  organizationName: string;
  prefillEmail: string | null;
  message?: string;
}

export interface VerifyCheckoutRequest {
  planCode: string;
  razorpaySubscriptionId: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  mode?: 'razorpay' | 'sandbox';
}

export interface CreateTopUpOrderResponse {
  mode: 'razorpay' | 'sandbox';
  keyId: string | null;
  orderId: string;
  packCode: TopUpPackCode;
  packName: string;
  credits: number;
  amountInrPaise: number;
  currency: string;
  organizationName: string;
  message?: string;
}

export interface VerifyTopUpOrderRequest {
  packCode: TopUpPackCode;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  mode?: 'razorpay' | 'sandbox';
}

export interface AdminOverridePlanRequest {
  planCode: string;
  status?: SubscriptionStatus;
  durationDays?: number;
  customMonthlyAiGenerations?: number | null;
  customMaxStudents?: number | null;
  customMaxTeachers?: number | null;
  grantBonusAiCredits?: number;
  reason?: string;
}
