import { apiClient } from '@/lib/api/client';
import type {
  AdminOverridePlanRequest,
  CreateCheckoutResponse,
  CreateTopUpOrderResponse,
  OrganizationBillingSummary,
  SubscriptionPlanDto,
  TopUpPackCode,
  VerifyCheckoutRequest,
  VerifyTopUpOrderRequest,
} from '../types/billing.types';

export const billingApi = {
  getPlans: async (): Promise<SubscriptionPlanDto[]> => {
    const res = await apiClient.get<SubscriptionPlanDto[]>('/billing/plans');
    return res.data;
  },

  getOrganizationBilling: async (
    organizationId: string,
  ): Promise<OrganizationBillingSummary> => {
    const res = await apiClient.get<OrganizationBillingSummary>(
      `/organizations/${organizationId}/billing`,
    );
    return res.data;
  },

  createSubscriptionCheckout: async (
    organizationId: string,
    planCode: string,
  ): Promise<CreateCheckoutResponse> => {
    const res = await apiClient.post<CreateCheckoutResponse>(
      `/organizations/${organizationId}/billing/subscribe`,
      { planCode },
    );
    return res.data;
  },

  verifyCheckout: async (
    organizationId: string,
    data: VerifyCheckoutRequest,
  ): Promise<{ activated: boolean; planCode: string; planName: string; status: string }> => {
    const res = await apiClient.post<{
      activated: boolean;
      planCode: string;
      planName: string;
      status: string;
    }>(`/organizations/${organizationId}/billing/verify`, data);
    return res.data;
  },

  createTopUpOrder: async (
    organizationId: string,
    packCode: TopUpPackCode,
  ): Promise<CreateTopUpOrderResponse> => {
    const res = await apiClient.post<CreateTopUpOrderResponse>(
      `/organizations/${organizationId}/billing/top-up`,
      { packCode },
    );
    return res.data;
  },

  verifyTopUpOrder: async (
    organizationId: string,
    data: VerifyTopUpOrderRequest,
  ): Promise<{
    credited: boolean;
    duplicate: boolean;
    creditsAdded: number;
    bonusAiCredits: number;
    packCode: TopUpPackCode;
    packName: string;
  }> => {
    const res = await apiClient.post<{
      credited: boolean;
      duplicate: boolean;
      creditsAdded: number;
      bonusAiCredits: number;
      packCode: TopUpPackCode;
      packName: string;
    }>(`/organizations/${organizationId}/billing/top-up/verify`, data);
    return res.data;
  },

  cancelSubscription: async (
    organizationId: string,
  ): Promise<{ cancelled: boolean; status: string }> => {
    const res = await apiClient.post<{ cancelled: boolean; status: string }>(
      `/organizations/${organizationId}/billing/cancel`,
    );
    return res.data;
  },

  adminOverridePlan: async (
    organizationId: string,
    data: AdminOverridePlanRequest,
  ): Promise<{
    updated: boolean;
    organizationId: string;
    organizationName: string;
    planCode: string;
    planName: string;
    status: string;
    bonusAiCredits: number;
    effectiveLimits?: {
      maxStudents: number;
      maxTeachers: number;
      monthlyAiGenerations: number;
      hasCustomLimits: boolean;
    };
  }> => {
    const res = await apiClient.patch<{
      updated: boolean;
      organizationId: string;
      organizationName: string;
      planCode: string;
      planName: string;
      status: string;
      bonusAiCredits: number;
      effectiveLimits?: {
        maxStudents: number;
        maxTeachers: number;
        monthlyAiGenerations: number;
        hasCustomLimits: boolean;
      };
    }>(`/admin/organizations/${organizationId}/plan`, data);
    return res.data;
  },
};
