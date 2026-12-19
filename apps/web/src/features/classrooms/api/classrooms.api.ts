import { apiClient } from '@/lib/api/client';
import type {
  BulkImportStudentsRequest,
  BulkImportStudentsResponse,
  Classroom,
  ClassroomInviteInfo,
  CreateClassroomRequest,
  JoinClassroomInviteRequest,
  JoinClassroomInviteResponse,
} from '../types/classroom.types.js';

export interface OrganizationStudent {
  id: string;
  userId: string;
  username: string;
  email: string;
  phone?: string | null;
  parentPhone?: string | null;
  rollNumber?: string | null;
  role: string;
  joinedAt: string;
}

export const classroomsApi = {
  getClassrooms: async (organizationId?: string): Promise<Classroom[]> => {
    const response = await apiClient.get<Classroom[]>('/classrooms', {
      params: organizationId ? { organizationId } : undefined,
    });
    return response.data;
  },

  getClassroomDetails: async (classroomId: string): Promise<Classroom> => {
    const response = await apiClient.get<Classroom>(`/classrooms/${classroomId}`);
    return response.data;
  },

  getOrganizationStudents: async (organizationId: string): Promise<OrganizationStudent[]> => {
    const response = await apiClient.get<OrganizationStudent[]>(`/organizations/${organizationId}/students`);
    return response.data;
  },

  createClassroom: async (data: CreateClassroomRequest): Promise<Classroom> => {
    const response = await apiClient.post<Classroom>('/classrooms', data);
    return response.data;
  },

  regenerateInviteCode: async (
    classroomId: string,
  ): Promise<{ classroomId: string; inviteCode: string; inviteEnabled: boolean }> => {
    const response = await apiClient.post<{
      classroomId: string;
      inviteCode: string;
      inviteEnabled: boolean;
    }>(`/classrooms/${classroomId}/invite-code/regenerate`);
    return response.data;
  },

  updateInviteSettings: async (
    classroomId: string,
    inviteEnabled: boolean,
  ): Promise<{ classroomId: string; inviteCode: string; inviteEnabled: boolean }> => {
    const response = await apiClient.patch<{
      classroomId: string;
      inviteCode: string;
      inviteEnabled: boolean;
    }>(`/classrooms/${classroomId}/invite-settings`, { inviteEnabled });
    return response.data;
  },

  getInviteInfo: async (inviteCode: string): Promise<ClassroomInviteInfo> => {
    const response = await apiClient.get<ClassroomInviteInfo>(
      `/classrooms/invite/${encodeURIComponent(inviteCode)}`,
    );
    return response.data;
  },

  joinClassroomByInvite: async (
    inviteCode: string,
    data: JoinClassroomInviteRequest,
  ): Promise<JoinClassroomInviteResponse> => {
    const response = await apiClient.post<JoinClassroomInviteResponse>(
      `/classrooms/invite/${encodeURIComponent(inviteCode)}/join`,
      data,
    );
    return response.data;
  },

  addTeacher: async (classroomId: string, teacherId: string): Promise<void> => {
    await apiClient.post(`/classrooms/${classroomId}/teachers`, { teacherId });
  },

  removeTeacher: async (classroomId: string, teacherId: string): Promise<void> => {
    await apiClient.delete(`/classrooms/${classroomId}/teachers/${teacherId}`);
  },

  addStudent: async (classroomId: string, studentId: string): Promise<void> => {
    await apiClient.post(`/classrooms/${classroomId}/students`, { studentId });
  },

  removeStudent: async (classroomId: string, studentId: string): Promise<void> => {
    await apiClient.delete(`/classrooms/${classroomId}/students/${studentId}`);
  },

  createOrgStudent: async (
    organizationId: string,
    data: {
      email?: string;
      username: string;
      tempPassword?: string;
      phone?: string;
      parentPhone?: string;
      rollNumber?: string;
      classroomId?: string;
    },
  ): Promise<OrganizationStudent> => {
    const response = await apiClient.post<OrganizationStudent>(
      `/organizations/${organizationId}/students`,
      data,
    );
    return response.data;
  },

  bulkImportStudents: async (
    organizationId: string,
    data: BulkImportStudentsRequest,
  ): Promise<BulkImportStudentsResponse> => {
    const response = await apiClient.post<BulkImportStudentsResponse>(
      `/organizations/${organizationId}/students/bulk-import`,
      data,
    );
    return response.data;
  },

  createOrgTeacher: async (
    organizationId: string,
    data: { email: string; username: string; tempPassword?: string },
  ): Promise<OrganizationStudent> => {
    const response = await apiClient.post<OrganizationStudent>(
      `/organizations/${organizationId}/teachers`,
      data,
    );
    return response.data;
  },

  updateMember: async (
    organizationId: string,
    userId: string,
    data: {
      username?: string;
      email?: string;
      phone?: string;
      parentPhone?: string;
      rollNumber?: string;
      role?: 'admin' | 'teacher' | 'student';
      isActive?: boolean;
      password?: string;
    },
  ): Promise<OrganizationStudent> => {
    const response = await apiClient.patch<OrganizationStudent>(
      `/organizations/${organizationId}/members/${userId}`,
      data,
    );
    return response.data;
  },

  deleteMember: async (
    organizationId: string,
    userId: string,
  ): Promise<{ success: boolean; message: string }> => {
    const response = await apiClient.delete<{ success: boolean; message: string }>(
      `/organizations/${organizationId}/members/${userId}`,
    );
    return response.data;
  },
};
