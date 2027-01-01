import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { PageLoading, SessionLoader } from './components/PageState';

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((mod) => ({ default: mod.DashboardPage })));
const DepositsPage = lazy(() => import('./pages/DepositsPage').then((mod) => ({ default: mod.DepositsPage })));
const AddDepositPage = lazy(() => import('./pages/AddDepositPage').then((mod) => ({ default: mod.AddDepositPage })));
const DepositDetailsPage = lazy(() => import('./pages/DepositDetailsPage').then((mod) => ({ default: mod.DepositDetailsPage })));
const ContributionsPage = lazy(() => import('./pages/ContributionsPage').then((mod) => ({ default: mod.ContributionsPage })));
const ContributionSummaryPage = lazy(() => import('./pages/ContributionSummaryPage').then((mod) => ({ default: mod.ContributionSummaryPage })));
const OwnershipPage = lazy(() => import('./pages/OwnershipPage').then((mod) => ({ default: mod.OwnershipPage })));
const WithdrawalsPage = lazy(() => import('./pages/WithdrawalsPage').then((mod) => ({ default: mod.WithdrawalsPage })));
const WithdrawalDetailsPage = lazy(() => import('./pages/WithdrawalDetailsPage').then((mod) => ({ default: mod.WithdrawalDetailsPage })));
const GoalsPage = lazy(() => import('./pages/GoalsPage').then((mod) => ({ default: mod.GoalsPage })));
const BalancePage = lazy(() => import('./pages/BalancePage').then((mod) => ({ default: mod.BalancePage })));
const ReconciliationPage = lazy(() => import('./pages/ReconciliationPage').then((mod) => ({ default: mod.ReconciliationPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((mod) => ({ default: mod.ReportsPage })));
const ReviewsPage = lazy(() => import('./pages/ReviewsPage').then((mod) => ({ default: mod.ReviewsPage })));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage').then((mod) => ({ default: mod.NotificationsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((mod) => ({ default: mod.SettingsPage })));
const SecurityPage = lazy(() => import('./pages/SecurityPage').then((mod) => ({ default: mod.SecurityPage })));
const AuditPage = lazy(() => import('./pages/AuditPage').then((mod) => ({ default: mod.AuditPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((mod) => ({ default: mod.NotFoundPage })));

function GuestOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <SessionLoader />;
  if (user) return <Navigate to="/" replace />;
  return children;
}

function Protected() {
  const { user, loading } = useAuth();
  if (loading) return <SessionLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <AppLayout />;
}

function PageFallback() {
  return <PageLoading label="Loading page..." />;
}

export default function App() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
        <Route path="/forgot-password" element={<GuestOnly><ForgotPasswordPage /></GuestOnly>} />
        <Route path="/reset-password" element={<GuestOnly><ResetPasswordPage /></GuestOnly>} />
        <Route element={<Protected />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/deposits" element={<DepositsPage />} />
          <Route path="/deposits/new" element={<AddDepositPage />} />
          <Route path="/deposits/:id" element={<DepositDetailsPage />} />
          <Route path="/contributions" element={<ContributionsPage />} />
          <Route path="/contributions/summary" element={<ContributionSummaryPage />} />
          <Route path="/ownership" element={<OwnershipPage />} />
          <Route path="/withdrawals" element={<WithdrawalsPage />} />
          <Route path="/withdrawals/:id" element={<WithdrawalDetailsPage />} />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/balance" element={<BalancePage />} />
          <Route path="/reconciliation" element={<ReconciliationPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/reviews" element={<ReviewsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/security" element={<SecurityPage />} />
          <Route path="/audit" element={<AuditPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
