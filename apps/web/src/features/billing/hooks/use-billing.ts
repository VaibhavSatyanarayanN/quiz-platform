import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { billingApi } from '../api/billing.api';
import type {
  AdminOverridePlanRequest,
  TopUpPackCode,
  VerifyCheckoutRequest,
  VerifyTopUpOrderRequest,
} from '../types/billing.types';

export function useBillingPlans() {
  return useQuery({
    queryKey: ['billing-plans'],
    queryFn: () => billingApi.getPlans(),
    staleTime: 10 * 60 * 1000,
  });
}

export function useOrganizationBilling(organizationId?: string) {
  return useQuery({
    queryKey: ['organization-billing', organizationId],
    queryFn: () => billingApi.getOrganizationBilling(organizationId!),
    enabled: !!organizationId,
  });
}

export function useSubscribeOrganization() {
  return useMutation({
    mutationFn: ({ organizationId, planCode }: { organizationId: string; planCode: string }) =>
      billingApi.createSubscriptionCheckout(organizationId, planCode),
  });
}

export function useVerifyCheckout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      organizationId,
      data,
    }: {
      organizationId: string;
      data: VerifyCheckoutRequest;
    }) => billingApi.verifyCheckout(organizationId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['organization-billing', variables.organizationId],
      });
    },
  });
}

export function useCreateTopUpOrder() {
  return useMutation({
    mutationFn: ({
      organizationId,
      packCode,
    }: {
      organizationId: string;
      packCode: TopUpPackCode;
    }) => billingApi.createTopUpOrder(organizationId, packCode),
  });
}

export function useVerifyTopUpOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      organizationId,
      data,
    }: {
      organizationId: string;
      data: VerifyTopUpOrderRequest;
    }) => billingApi.verifyTopUpOrder(organizationId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['organization-billing', variables.organizationId],
      });
    },
  });
}

export function useCancelSubscription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (organizationId: string) => billingApi.cancelSubscription(organizationId),
    onSuccess: (_, organizationId) => {
      queryClient.invalidateQueries({
        queryKey: ['organization-billing', organizationId],
      });
    },
  });
}

export function useAdminOverridePlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      organizationId,
      data,
    }: {
      organizationId: string;
      data: AdminOverridePlanRequest;
    }) => billingApi.adminOverridePlan(organizationId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['organization-billing', variables.organizationId],
      });
      queryClient.invalidateQueries({ queryKey: ['admin-organizations'] });
    },
  });
}
