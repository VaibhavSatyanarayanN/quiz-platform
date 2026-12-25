import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../hooks/use-auth';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { AppLayout } from '@/components/layout/AppLayout';
import type { UserRole } from '@/types/user.types';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading, didLogout } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingSpinner message="Authenticating session..." />;
  }

  if (!isAuthenticated || !user) {
    if (didLogout) {
      return <Navigate to="/" replace />;
    }
    const nextPath = `${location.pathname}${location.search}`;
    const loginTarget =
      nextPath && nextPath !== '/' && nextPath !== '/dashboard'
        ? `/login?redirect=${encodeURIComponent(nextPath)}`
        : '/login';
    return <Navigate to={loginTarget} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role as UserRole)) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );
}
