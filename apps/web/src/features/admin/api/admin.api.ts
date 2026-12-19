import { apiClient } from '@/lib/api/client';
import type {
  AdminOverview,
  AdminOrganizationListItem,
  AdminOrganizationListResponse,
  AdminCreatorListResponse,
  AdminCreatorItem,
  CreateOrganizationRequest,
  UpdateOrganizationRequest,
  CreateCreatorRequest,
  UpdateCreatorRequest,
} from '../types/admin.types';

export const adminApi = {
  getOverview: async (): Promise<AdminOverview> => {
    const response = await apiClient.get<AdminOverview>('/admin/overview');
    return response.data;
  },

  getOrganizations: async (): Promise<AdminOrganizationListResponse> => {
    const response = await apiClient.get<AdminOrganizationListResponse>('/admin/organizations');
    return response.data;
  },

  createOrganization: async (data: CreateOrganizationRequest): Promise<AdminOrganizationListItem> => {
    const response = await apiClient.post<AdminOrganizationListItem>('/admin/organizations', data);
    return response.data;
  },

  updateOrganization: async (
    organizationId: string,
    data: UpdateOrganizationRequest,
  ): Promise<AdminOrganizationListItem> => {
    const response = await apiClient.patch<AdminOrganizationListItem>(
      `/admin/organizations/${organizationId}`,
      data,
    );
    return response.data;
  },

  deleteOrganization: async (organizationId: string): Promise<{ success: boolean; message: string }> => {
    const response = await apiClient.delete<{ success: boolean; message: string }>(
      `/admin/organizations/${organizationId}`,
    );
    return response.data;
  },

  getOrganization: async (organizationId: string): Promise<AdminOrganizationListItem> => {
    const response = await apiClient.get<AdminOrganizationListItem>(`/admin/organizations/${organizationId}`);
    return response.data;
  },

  getOrganizationCreators: async (organizationId: string): Promise<AdminCreatorListResponse> => {
    const response = await apiClient.get<AdminCreatorListResponse>(`/organizations/${organizationId}/creators`);
    return response.data;
  },

  createOrganizationCreator: async (
    organizationId: string,
    data: CreateCreatorRequest,
  ): Promise<AdminCreatorItem> => {
    const response = await apiClient.post<AdminCreatorItem>(`/admin/organizations/${organizationId}/creators`, data);
    return response.data;
  },

  updateCreator: async (
    organizationId: string,
    userId: string,
    data: UpdateCreatorRequest,
  ): Promise<AdminCreatorItem> => {
    const response = await apiClient.patch<AdminCreatorItem>(
      `/admin/organizations/${organizationId}/creators/${userId}`,
      data,
    );
    return response.data;
  },

  deleteCreator: async (
    organizationId: string,
    userId: string,
  ): Promise<{ success: boolean; message: string }> => {
    const response = await apiClient.delete<{ success: boolean; message: string }>(
      `/admin/organizations/${organizationId}/creators/${userId}`,
    );
    return response.data;
  },

  updateCreatorStatus: async (
    organizationId: string,
    userId: string,
    isActive: boolean,
  ): Promise<AdminCreatorItem> => {
    const response = await apiClient.patch<AdminCreatorItem>(
      `/admin/organizations/${organizationId}/creators/${userId}/status`,
      { isActive },
    );
    return response.data;
  },

  getUsers: async (params?: { role?: string; search?: string }): Promise<{ items: import('../types/admin.types').AdminUserItem[]; total: number }> => {
    const response = await apiClient.get<{ items: import('../types/admin.types').AdminUserItem[]; total: number }>(
      '/admin/users',
      { params },
    );
    return response.data;
  },

  updateUser: async (
    userId: string,
    data: import('../types/admin.types').UpdateUserRequest,
  ): Promise<import('../types/admin.types').AdminUserItem> => {
    const response = await apiClient.patch<import('../types/admin.types').AdminUserItem>(
      `/admin/users/${userId}`,
      data,
    );
    return response.data;
  },

  deleteUser: async (userId: string): Promise<{ success: boolean; message: string }> => {
    const response = await apiClient.delete<{ success: boolean; message: string }>(
      `/admin/users/${userId}`,
    );
    return response.data;
  },
};
