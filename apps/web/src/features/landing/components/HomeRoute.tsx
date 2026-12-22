import React from 'react';
import { Navigate } from 'react-router';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { LandingPage } from '../pages/LandingPage';

/**
 * Root route (/):
 * - Unauthenticated visitors immediately see the Inquizia AI public landing page (frame 0, zero API block).
 * - Authenticated users are sent directly to their workspace dashboard.
 */
export const HomeRoute: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingSpinner message="Opening workspace..." />;
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <LandingPage />;
};

export default HomeRoute;
