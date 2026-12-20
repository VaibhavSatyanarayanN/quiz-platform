import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../api/admin.api';
import type {
  CreateOrganizationRequest,
  UpdateOrganizationRequest,
  CreateCreatorRequest,
  UpdateCreatorRequest,
} from '../types/admin.types';

export const adminKeys = {
  all: ['admin'] as const,
  overview: () => [...adminKeys.all, 'overview'] as const,
  organizations: () => [...adminKeys.all, 'organizations'] as const,
  organizationDetail: (id: string) => [...adminKeys.all, 'organization', id] as const,
  creators: (orgId: string) => [...adminKeys.all, 'creators', orgId] as const,
  users: (params?: { role?: string; search?: string }) => [...adminKeys.all, 'users', params] as const,
};

export function useAdminOverview() {
  return useQuery({
    queryKey: adminKeys.overview(),
    queryFn: adminApi.getOverview,
  });
}

export function useAdminOrganizations(enabled = true) {
  return useQuery({
    queryKey: adminKeys.organizations(),
    queryFn: adminApi.getOrganizations,
    enabled,
  });
}

export function useAdminOrganizationDetails(organizationId: string) {
  return useQuery({
    queryKey: adminKeys.organizationDetail(organizationId),
    queryFn: () => adminApi.getOrganization(organizationId),
    enabled: !!organizationId,
  });
}

export function useAdminOrganizationCreators(organizationId: string) {
  return useQuery({
    queryKey: adminKeys.creators(organizationId),
    queryFn: () => adminApi.getOrganizationCreators(organizationId),
    enabled: !!organizationId,
  });
}

export function useCreateOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateOrganizationRequest) => adminApi.createOrganization(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.organizations() });
      queryClient.invalidateQueries({ queryKey: adminKeys.overview() });
    },
  });
}

export function useUpdateOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      organizationId,
      data,
    }: {
      organizationId: string;
      data: UpdateOrganizationRequest;
    }) => adminApi.updateOrganization(organizationId, data),
    onSuccess: (_, { organizationId }) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.organizations() });
      queryClient.invalidateQueries({ queryKey: adminKeys.organizationDetail(organizationId) });
      queryClient.invalidateQueries({ queryKey: adminKeys.overview() });
    },
  });
}

export function useDeleteOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (organizationId: string) => adminApi.deleteOrganization(organizationId),
    onSuccess: (_, organizationId) => {
      queryClient.removeQueries({ queryKey: adminKeys.organizationDetail(organizationId) });
      queryClient.invalidateQueries({ queryKey: adminKeys.organizations() });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
  });
}

export function useCreateOrganizationCreator() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      organizationId,
      data,
    }: {
      organizationId: string;
      data: CreateCreatorRequest;
    }) => adminApi.createOrganizationCreator(organizationId, data),
    onSuccess: (_, { organizationId }) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.creators(organizationId) });
      queryClient.invalidateQueries({ queryKey: adminKeys.organizationDetail(organizationId) });
      queryClient.invalidateQueries({ queryKey: adminKeys.overview() });
    },
  });
}

export function useUpdateCreator() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      organizationId,
      userId,
      data,
    }: {
      organizationId: string;
      userId: string;
      data: UpdateCreatorRequest;
    }) => adminApi.updateCreator(organizationId, userId, data),
    onSuccess: (_, { organizationId }) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.creators(organizationId) });
      queryClient.invalidateQueries({ queryKey: adminKeys.organizationDetail(organizationId) });
      queryClient.invalidateQueries({ queryKey: adminKeys.overview() });
    },
  });
}

export function useDeleteCreator() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      organizationId,
      userId,
    }: {
      organizationId: string;
      userId: string;
    }) => adminApi.deleteCreator(organizationId, userId),
    onSuccess: (_, { organizationId }) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.creators(organizationId) });
      queryClient.invalidateQueries({ queryKey: adminKeys.organizationDetail(organizationId) });
      queryClient.invalidateQueries({ queryKey: adminKeys.overview() });
    },
  });
}

export function useUpdateCreatorStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      organizationId,
      userId,
      isActive,
    }: {
      organizationId: string;
      userId: string;
      isActive: boolean;
    }) => adminApi.updateCreatorStatus(organizationId, userId, isActive),
    onSuccess: (_, { organizationId }) => {
      queryClient.invalidateQueries({ queryKey: adminKeys.creators(organizationId) });
      queryClient.invalidateQueries({ queryKey: adminKeys.organizationDetail(organizationId) });
      queryClient.invalidateQueries({ queryKey: adminKeys.overview() });
    },
  });
}

export function useAdminUsers(params?: { role?: string; search?: string }) {
  return useQuery({
    queryKey: adminKeys.users(params),
    queryFn: () => adminApi.getUsers(params),
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      userId,
      data,
    }: {
      userId: string;
      data: import('../types/admin.types').UpdateUserRequest;
    }) => adminApi.updateUser(userId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: adminKeys.overview() });
    },
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) => adminApi.deleteUser(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: adminKeys.overview() });
    },
  });
}
