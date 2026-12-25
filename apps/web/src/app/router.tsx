import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router';
import { ProtectedRoute } from '@/features/auth/components/ProtectedRoute';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';

const HomeRoute = lazy(() => import('@/features/landing/components/HomeRoute'));
const LandingPage = lazy(() => import('@/features/landing/pages/LandingPage'));
const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/features/auth/pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('@/features/auth/pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/features/auth/pages/ResetPasswordPage'));
const PrivacyPolicyPage = lazy(() =>
  import('@/features/legal/pages/LegalPages').then((m) => ({ default: m.PrivacyPolicyPage })),
);
const TermsOfServicePage = lazy(() =>
  import('@/features/legal/pages/LegalPages').then((m) => ({ default: m.TermsOfServicePage })),
);
const RefundPolicyPage = lazy(() =>
  import('@/features/legal/pages/LegalPages').then((m) => ({ default: m.RefundPolicyPage })),
);
const ContactPage = lazy(() =>
  import('@/features/legal/pages/LegalPages').then((m) => ({ default: m.ContactPage })),
);
const DashboardPage = lazy(() => import('@/features/quizzes/pages/DashboardPage'));
const CreatorQuizListPage = lazy(() => import('@/features/quizzes/pages/CreatorQuizListPage'));
const CreatorQuizDetailPage = lazy(() => import('@/features/quizzes/pages/CreatorQuizDetailPage'));
const AiGenerationReviewPage = lazy(() => import('@/features/quizzes/pages/AiGenerationReviewPage'));
const CreateQuizPage = lazy(() => import('@/features/quizzes/pages/CreateQuizPage'));
const QuizEditPage = lazy(() => import('@/features/quizzes/pages/QuizEditPage'));
const QuizVersionPage = lazy(() => import('@/features/quizzes/pages/QuizVersionPage'));
const QuizPreviewPage = lazy(() => import('@/features/quizzes/pages/QuizPreviewPage'));
const QuizAttemptPage = lazy(() => import('@/features/attempts/pages/QuizAttemptPage'));
const QuizResultPage = lazy(() => import('@/features/attempts/pages/QuizResultPage'));
const AttemptHistoryPage = lazy(() => import('@/features/attempts/pages/AttemptHistoryPage'));
const ProfilePage = lazy(() => import('@/features/profile/pages/ProfilePage'));
const AdminDashboardPage = lazy(() => import('@/features/admin/pages/AdminDashboardPage'));
const AdminOrganizationsPage = lazy(() => import('@/features/admin/pages/AdminOrganizationsPage'));
const AdminOrganizationDetailPage = lazy(() => import('@/features/admin/pages/AdminOrganizationDetailPage'));
const AdminOrganizationPlanPage = lazy(() => import('@/features/admin/pages/AdminOrganizationPlanPage'));
const AdminUsersPage = lazy(() => import('@/features/admin/pages/AdminUsersPage'));
const QuizAnalyticsPage = lazy(() => import('@/features/analytics/pages/QuizAnalyticsPage'));
const ClassroomListPage = lazy(() => import('@/features/classrooms/pages/ClassroomListPage'));
const ClassroomDetailPage = lazy(() => import('@/features/classrooms/pages/ClassroomDetailPage'));
const JoinClassroomPage = lazy(() => import('@/features/classrooms/pages/JoinClassroomPage'));
const StudentDashboardPage = lazy(() => import('@/features/dashboards/pages/StudentDashboardPage'));
const TeacherDashboardPage = lazy(() => import('@/features/dashboards/pages/TeacherDashboardPage'));
const OrganizationMembersPage = lazy(() => import('@/features/organizations/pages/OrganizationMembersPage'));
const OrganizationBillingPage = lazy(() => import('@/features/billing/pages/OrganizationBillingPage'));
const LiveJoinPage = lazy(() => import('@/features/live/pages/LiveJoinPage'));
const LivePlayerPage = lazy(() => import('@/features/live/pages/LivePlayerPage'));
const LiveHostConsolePage = lazy(() => import('@/features/live/pages/LiveHostConsolePage'));
const FlashcardStudioPage = lazy(() => import('@/features/study/pages/FlashcardStudioPage'));
const FlashcardDeckStudyPage = lazy(() => import('@/features/study/pages/FlashcardDeckStudyPage'));
const PrintableQuizPage = lazy(() => import('@/features/quizzes/pages/PrintableQuizPage'));
const PublicQuizLinkPage = lazy(() => import('@/features/quizzes/pages/PublicQuizLinkPage'));
const NotFoundPage = lazy(() => import('@/components/feedback/NotFoundPage'));

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<LoadingSpinner message="Loading view..." />}>
        <Routes>
          {/* Public landing, authentication, invite & live classroom join routes */}
          <Route path="/" element={<HomeRoute />} />
          <Route path="/welcome" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsOfServicePage />} />
          <Route path="/refund-policy" element={<RefundPolicyPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/join/:inviteCode" element={<JoinClassroomPage />} />
          <Route path="/q/:shareCode" element={<PublicQuizLinkPage />} />
          <Route path="/live" element={<LiveJoinPage />} />
          <Route path="/live/play/:sessionId" element={<LivePlayerPage />} />

          {/* Authenticated user routes */}
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/student/dashboard" element={<StudentDashboardPage />} />
            <Route path="/attempts" element={<AttemptHistoryPage />} />
            <Route path="/quizzes/:quizId/attempts" element={<AttemptHistoryPage />} />
            <Route path="/attempts/:attemptId" element={<QuizAttemptPage />} />
            <Route path="/attempts/:attemptId/result" element={<QuizResultPage />} />
            <Route path="/quiz/:quizId/versions/:quizVersionId" element={<QuizPreviewPage />} />
            <Route path="/quizzes/:quizId/versions/:quizVersionId" element={<QuizPreviewPage />} />
            <Route path="/quizzes/:quizId/take" element={<QuizPreviewPage />} />
            <Route path="/quizzes/:quizId/published" element={<QuizPreviewPage />} />
            <Route path="/study/flashcards" element={<FlashcardStudioPage />} />
            <Route path="/study/flashcards/:deckId" element={<FlashcardDeckStudyPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>

          {/* Creator / Teacher / Admin routes */}
          <Route element={<ProtectedRoute allowedRoles={['creator', 'admin']} />}>
            <Route path="/teacher/dashboard" element={<TeacherDashboardPage />} />
            <Route path="/quizzes" element={<CreatorQuizListPage />} />
            <Route path="/quizzes/new" element={<CreateQuizPage />} />
            <Route path="/quizzes/:quizId" element={<CreatorQuizDetailPage />} />
            <Route path="/quizzes/:quizId/print" element={<PrintableQuizPage />} />
            <Route
              path="/quizzes/:quizId/ai-generations/:generationId/review"
              element={<AiGenerationReviewPage />}
            />
            <Route path="/quizzes/:quizId/analytics" element={<QuizAnalyticsPage />} />
            <Route path="/creator/quizzes/:quizId/analytics" element={<QuizAnalyticsPage />} />
            <Route path="/quizzes/:quizId/edit" element={<QuizEditPage />} />
            <Route path="/quizzes/:quizId/versions/:versionId" element={<QuizVersionPage />} />
            <Route path="/classrooms" element={<ClassroomListPage />} />
            <Route path="/classrooms/:classroomId" element={<ClassroomDetailPage />} />
            <Route path="/organization/members" element={<OrganizationMembersPage />} />
            <Route path="/organization/billing" element={<OrganizationBillingPage />} />
            <Route path="/live/host/:sessionId" element={<LiveHostConsolePage />} />
          </Route>

          {/* Platform Admin-only routes */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/admin/organizations" element={<AdminOrganizationsPage />} />
            <Route path="/admin/organizations/:organizationId" element={<AdminOrganizationDetailPage />} />
            <Route path="/admin/organizations/:organizationId/plan" element={<AdminOrganizationPlanPage />} />
            <Route path="/admin/users" element={<AdminUsersPage />} />
          </Route>

          {/* Catch-all 404 route */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
