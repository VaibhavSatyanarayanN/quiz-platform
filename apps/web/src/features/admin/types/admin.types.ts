export interface AdminOverview {
  totalOrganizations: number;
  activeOrganizations: number;
  totalCreators: number;
}

export interface AdminOrganizationListItem {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  creatorsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOrganizationListResponse {
  items: AdminOrganizationListItem[];
}

export interface AdminCreatorItem {
  id: string;
  userId: string;
  username: string;
  email: string;
  phone?: string | null;
  parentPhone?: string | null;
  rollNumber?: string | null;
  adminType?: string | null;
  isActive: boolean;
  role: string;
  createdAt: string;
}

export interface AdminCreatorListResponse {
  items: AdminCreatorItem[];
}

export interface CreateOrganizationRequest {
  name: string;
}

export interface UpdateOrganizationRequest {
  name?: string;
  slug?: string;
  isActive?: boolean;
}

export interface CreateCreatorRequest {
  email: string;
  username: string;
  password?: string;
  role?: 'admin' | 'teacher' | 'student';
  adminType?: 'principal' | 'manager';
  rollNumber?: string;
  phone?: string;
  parentPhone?: string;
}

export interface UpdateCreatorRequest {
  email?: string;
  username?: string;
  password?: string;
  role?: 'admin' | 'teacher' | 'student';
  adminType?: 'principal' | 'manager';
  rollNumber?: string;
  phone?: string;
  parentPhone?: string;
  isActive?: boolean;
}

export interface AdminUserItem {
  id: string;
  email: string;
  username: string;
  role: 'USER' | 'CREATOR' | 'ADMIN';
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUserListResponse {
  items: AdminUserItem[];
  total: number;
}

export interface UpdateUserRequest {
  email?: string;
  username?: string;
  role?: 'USER' | 'CREATOR' | 'ADMIN';
  isActive?: boolean;
  password?: string;
}
