import { createContext } from 'react';
import type { AuthUser, LoginResponse, OrganizationMembership } from '../types/auth.types';

export const authKeys = {
  all: ['auth'] as const,
  me: () => [...authKeys.all, 'me'] as const,
};

export interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isPlatformAdmin: boolean;
  isOrganizationCreator: boolean;
  isIndependentCreator: boolean;
  currentOrganization: OrganizationMembership | null;
  didLogout: boolean;
  clearLogoutFlag: () => void;
  login: (data: LoginResponse) => void;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
