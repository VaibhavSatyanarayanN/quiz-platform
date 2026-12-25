export const UserRole = {
  USER: 'user',
  CREATOR: 'creator',
  ADMIN: 'admin',
} as const;

export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export interface OrganizationMembership {
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  role: string;
  adminType?: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  username: string;
  password: string;
  organizationName?: string;
  joinQuizShareCode?: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
}

export interface RegisterResponse {
  id: string;
  email: string;
  username: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  organization?: {
    id: string;
    name: string;
    slug: string;
    role: string;
    adminType?: string | null;
  };
}

export interface AuthUser {
  userId: string;
  role: UserRole;
  platformRole?: UserRole;
  email?: string;
  username?: string;
  mustChangePassword?: boolean;
  organizations?: OrganizationMembership[];
}
