import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { MutationCache, QueryClientProvider } from '@tanstack/react-query';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { LazyMotion, MotionConfig } from 'framer-motion';

const loadMotionFeatures = () =>
  import('../components/motion/motion-features.js').then((module) => module.default);
import { AppToaster } from '../components/ui/AppToaster.js';
import { ServerOfflineBanner } from '../components/status/ServerOfflineBanner.js';
import { toastMutationError, toastMutationSuccess } from '../utils/toast.js';
import { AuthProvider } from './AuthProvider.js';
import { ConnectionStatusProvider } from './ConnectionStatusProvider.js';
import { PublicLayout } from '../layouts/PublicLayout.js';
import { WorkspaceLayout } from '../layouts/WorkspaceLayout.js';
import { RouteLoader } from '../components/ui/AppLoader.js';
import { useAuthStore } from '../stores/auth.store.js';
import { createQueryClient } from '../services/cache/cache-policy.js';
import {
  attachClientCachePersistence,
  clientCacheScope,
  switchClientCacheScope,
} from '../services/cache/persisted-cache.js';

/** Pages are loaded per route so heavy feature code stays out of the initial bundle. */
function lazyPage<T extends React.ComponentType<Record<string, never>>>(loader: () => Promise<T>) {
  return React.lazy(() => loader().then((Component) => ({ default: Component })));
}

const LoginPage = lazyPage(() => import('../workspaces/auth/pages/LoginPage.js').then((m) => m.LoginPage));
const RegisterPage = lazyPage(() => import('../workspaces/auth/pages/RegisterPage.js').then((m) => m.RegisterPage));
const ClassesSubjectsPage = lazyPage(() => import('../workspaces/schooladmin/pages/ClassesSubjectsPage.js').then((m) => m.ClassesSubjectsPage));
const StudentsRosterPage = lazyPage(() => import('../workspaces/schooladmin/pages/StudentsRosterPage.js').then((m) => m.StudentsRosterPage));
const TeachersPage = lazyPage(() => import('../workspaces/schooladmin/pages/TeachersPage.js').then((m) => m.TeachersPage));
const ExaminationsPage = lazyPage(() => import('../workspaces/schooladmin/pages/ExaminationsPage.js').then((m) => m.ExaminationsPage));
const MarksManagementPage = lazyPage(() => import('../workspaces/schooladmin/pages/MarksManagementPage.js').then((m) => m.MarksManagementPage));
const RapidMarksEntryPage = lazyPage(() => import('../workspaces/schooladmin/pages/RapidMarksEntryPage.js').then((m) => m.RapidMarksEntryPage));
const ResultsPublicationPage = lazyPage(() => import('../workspaces/schooladmin/pages/ResultsPublicationPage.js').then((m) => m.ResultsPublicationPage));
const MarksheetsPage = lazyPage(() => import('../workspaces/schooladmin/pages/MarksheetsPage.js').then((m) => m.MarksheetsPage));
const AdmitCardsPage = lazyPage(() => import('../workspaces/schooladmin/pages/AdmitCardsPage.js').then((m) => m.AdmitCardsPage));
const HallPlanPage = lazyPage(() => import('../workspaces/schooladmin/pages/HallPlanPage.js').then((m) => m.HallPlanPage));
const CoScholasticPage = lazyPage(() => import('../workspaces/schooladmin/pages/CoScholasticPage.js').then((m) => m.CoScholasticPage));
const PublicResultsPage = lazyPage(() => import('../workspaces/publishedresults/pages/PublicResultsPage.js').then((m) => m.PublicResultsPage));
const PublicSchoolPage = lazyPage(() => import('../workspaces/publishedresults/pages/PublicSchoolPage.js').then((m) => m.PublicSchoolPage));
const PublicResultLookupPage = lazyPage(() => import('../workspaces/publishedresults/pages/PublicResultLookupPage.js').then((m) => m.PublicResultLookupPage));
const PublicResultViewPage = lazyPage(() => import('../workspaces/publishedresults/pages/PublicResultViewPage.js').then((m) => m.PublicResultViewPage));
const AcademicRecordsPlatformPage = lazyPage(() => import('../workspaces/public/pages/AcademicRecordsPlatformPage.js').then((m) => m.AcademicRecordsPlatformPage));
const AboutPage = lazyPage(() => import('../workspaces/public/pages/AboutPage.js').then((m) => m.AboutPage));
const TermsPage = lazyPage(() => import('../workspaces/public/pages/TermsPage.js').then((m) => m.TermsPage));
const PrivacyPage = lazyPage(() => import('../workspaces/public/pages/PrivacyPage.js').then((m) => m.PrivacyPage));
const CookiesPage = lazyPage(() => import('../workspaces/public/pages/CookiesPage.js').then((m) => m.CookiesPage));
const FaqPage = lazyPage(() => import('../workspaces/public/pages/FaqPage.js').then((m) => m.FaqPage));
const ContactPage = lazyPage(() => import('../workspaces/public/pages/ContactPage.js').then((m) => m.ContactPage));
const SchoolProfilePage = lazyPage(() => import('../workspaces/shared/pages/SchoolProfilePage.js').then((m) => m.SchoolProfilePage));
const UserProfilePage = lazyPage(() => import('../workspaces/shared/pages/UserProfilePage.js').then((m) => m.UserProfilePage));
const UserGuidePage = lazyPage(() => import('../workspaces/shared/pages/UserGuidePage.js').then((m) => m.UserGuidePage));
const TeacherExamsPage = lazyPage(() => import('../workspaces/teacher/pages/TeacherExamsPage.js').then((m) => m.TeacherExamsPage));
const TeacherResultsPage = lazyPage(() => import('../workspaces/teacher/pages/TeacherResultsPage.js').then((m) => m.TeacherResultsPage));

// Every mutation in every screen, tab and modal goes through this cache, so
// success/failure feedback stays consistent app-wide. Per-mutation `meta.toast`
// can supply a specific message or opt out when a custom toast is needed.
const mutationCache = new MutationCache({
  onSuccess: (_data, _variables, _context, mutation) => toastMutationSuccess(mutation),
  onError: (error, _variables, _context, mutation) => toastMutationError(error, mutation),
});

const queryClient = createQueryClient(mutationCache);
attachClientCachePersistence(queryClient);

const dashboardPathForRole = (role: 'SCHOOL_ADMIN' | 'TEACHER') =>
  role === 'SCHOOL_ADMIN' ? '/schooladmin' : '/teacher';

const ProtectedRoute: React.FC<{
  children: React.ReactNode;
  allowedRole?: 'SCHOOL_ADMIN' | 'TEACHER';
}> = ({ children, allowedRole }) => {
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  if (!isAuthenticated || !user) {
    return <Navigate to="/auth/login" replace />;
  }

  if (allowedRole && user.role !== allowedRole) {
    return <Navigate to={dashboardPathForRole(user.role)} replace />;
  }

  return <>{children}</>;
};

/** Old /students/:id links now open the same record as a modal over the roster. */
const StudentProfileLinkRedirect: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={`/schooladmin/students?student=${encodeURIComponent(id ?? '')}`} replace />;
};

const PublicOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  if (isAuthenticated && user) {
    return <Navigate to={dashboardPathForRole(user.role)} replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  const cacheScope = useAuthStore((state) => clientCacheScope(state.user, state.school));

  React.useEffect(() => {
    switchClientCacheScope(queryClient, cacheScope);
  }, [cacheScope]);

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() ?? '';

  return (
    <LazyMotion features={loadMotionFeatures}>
    <MotionConfig reducedMotion="user">
      <GoogleOAuthProvider clientId={googleClientId}>
        <QueryClientProvider client={queryClient}>
          <AppToaster />
          <ServerOfflineBanner />
          <ConnectionStatusProvider>
            <BrowserRouter>
              <AuthProvider>
              <React.Suspense fallback={<RouteLoader label="Loading your workspace…" />}>
              <Routes>
          {/* Public & Auth Doors */}
          <Route
            path="/auth/login"
            element={
              <PublicOnlyRoute>
                <LoginPage />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/auth/register"
            element={
              <PublicOnlyRoute>
                <RegisterPage />
              </PublicOnlyRoute>
            }
          />
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Navigate to="/publishedresults" replace />} />
            <Route path="/academic-records-platform" element={<AcademicRecordsPlatformPage />} />
            <Route path="/publishedresults" element={<PublicResultsPage />} />
            <Route path="/publishedresults/school/:schoolSlug" element={<PublicSchoolPage />} />
            <Route path="/publishedresults/:schoolSlug" element={<PublicResultLookupPage />} />
            <Route path="/publishedresults/:schoolSlug/result" element={<PublicResultViewPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/cookies" element={<CookiesPage />} />
          </Route>

          {/* Full-screen focus mode — intentionally outside the workspace chrome */}
          <Route
            path="/schooladmin/marks/rapid"
            element={
              <ProtectedRoute allowedRole="SCHOOL_ADMIN">
                <RapidMarksEntryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/marks/rapid"
            element={
              <ProtectedRoute allowedRole="TEACHER">
                <RapidMarksEntryPage />
              </ProtectedRoute>
            }
          />

          {/* School Admin Workspace */}
          <Route
            path="/schooladmin"
            element={
              <ProtectedRoute allowedRole="SCHOOL_ADMIN">
                <WorkspaceLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/schooladmin/students" replace />} />
            <Route path="classes" element={<ClassesSubjectsPage />} />
            <Route path="subjects" element={<ClassesSubjectsPage />} />
            <Route path="co-scholastic" element={<ClassesSubjectsPage />} />
            <Route path="school" element={<SchoolProfilePage />} />
            <Route path="profile" element={<UserProfilePage />} />
            <Route path="guide" element={<UserGuidePage />} />
            <Route path="students" element={<StudentsRosterPage />} />
            <Route path="students/:id" element={<StudentProfileLinkRedirect />} />
            <Route path="teachers" element={<TeachersPage />} />
            <Route path="exams" element={<ExaminationsPage />} />
            <Route path="marks" element={<MarksManagementPage />} />
            <Route path="marksheets" element={<MarksheetsPage />} />
            <Route path="admit-cards" element={<AdmitCardsPage />} />
            <Route path="hall-plan" element={<HallPlanPage />} />
            <Route path="results" element={<ResultsPublicationPage />} />
            <Route path="co-scholastic-records" element={<CoScholasticPage />} />
            <Route path="*" element={<Navigate to="/schooladmin/students" replace />} />
          </Route>

          {/* Teacher Workspace */}
          <Route
            path="/teacher"
            element={
              <ProtectedRoute allowedRole="TEACHER">
                <WorkspaceLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/teacher/marks" replace />} />
            <Route path="exams" element={<TeacherExamsPage />} />
            <Route path="results" element={<TeacherResultsPage />} />
            <Route path="school" element={<SchoolProfilePage />} />
            <Route path="profile" element={<UserProfilePage />} />
            <Route path="guide" element={<UserGuidePage />} />
            <Route path="marks" element={<MarksManagementPage />} />
            <Route path="*" element={<Navigate to="/teacher/marks" replace />} />
          </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              </React.Suspense>
            </AuthProvider>
          </BrowserRouter>
        </ConnectionStatusProvider>
        </QueryClientProvider>
      </GoogleOAuthProvider>
    </MotionConfig>
    </LazyMotion>
  );
};
