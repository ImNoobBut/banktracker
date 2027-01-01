import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { DashboardPage } from './pages/DashboardPage';
import { DepositsPage } from './pages/DepositsPage';
import { AddDepositPage } from './pages/AddDepositPage';
import { DepositDetailsPage } from './pages/DepositDetailsPage';
import { ContributionsPage } from './pages/ContributionsPage';
import { ContributionSummaryPage } from './pages/ContributionSummaryPage';
import { OwnershipPage } from './pages/OwnershipPage';
import { WithdrawalsPage } from './pages/WithdrawalsPage';
import { WithdrawalDetailsPage } from './pages/WithdrawalDetailsPage';
import { GoalsPage } from './pages/GoalsPage';
import { BalancePage } from './pages/BalancePage';
import { ReconciliationPage } from './pages/ReconciliationPage';
import { ReportsPage } from './pages/ReportsPage';
import { ReviewsPage } from './pages/ReviewsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { SettingsPage } from './pages/SettingsPage';
import { SecurityPage } from './pages/SecurityPage';
import { AuditPage } from './pages/AuditPage';

function Protected() {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-8">Loading session...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <AppLayout />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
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
      </Route>
    </Routes>
  );
}
