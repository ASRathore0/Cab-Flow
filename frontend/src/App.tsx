import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { MetaProvider } from './context/MetaContext';
import { HomePage } from './pages/HomePage';
import { RoutesPage } from './pages/RoutesPage';
import { SearchTripsPage } from './pages/SearchTripsPage';
import { SeatSelectionPage } from './pages/SeatSelectionPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { BookingConfirmationPage } from './pages/BookingConfirmationPage';
import { TrackBookingPage } from './pages/TrackBookingPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { CustomerDashboardPage } from './pages/CustomerDashboardPage';
import { AboutUsPage, ContactPage, PolicyPage } from './pages/InfoPages';
import {
  DriverDashboardPage,
  DriverLoginPage,
  DriverProfilePage,
  DriverTripDetailPage,
  DriverTripsPage,
} from './pages/driver/DriverPortal';
import { AdminDashboardPage, AdminLoginPage } from './pages/admin/AdminLoginAndOverview';
import {
  AdminBookingsPage,
  AdminRoutesPage,
  AdminSchedulesPage,
} from './pages/admin/AdminOperationsPages';
import {
  AdminCustomersPage,
  AdminDriversPage,
  AdminPaymentsPage,
  AdminRefundsPage,
  AdminReportsPage,
  AdminSettingsPage,
  AdminVehiclesPage,
} from './pages/admin/AdminFleetAndFinancePages';
import type { UserRole } from './types';

function ProtectedRoute({
  allowedRoles,
  redirectTo,
  children,
}: {
  allowedRoles: UserRole[];
  redirectTo: string;
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F7F3] text-sm font-semibold text-[#101D35]">
        Verifying session...
      </div>
    );
  }

  if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
}

function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [pathname, search]);

  return null;
}

export function App() {
  return (
    <AuthProvider>
      <MetaProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            {/* Customer Public Website */}
            <Route path="/" element={<HomePage />} />
            <Route path="/routes" element={<RoutesPage />} />
            <Route path="/search" element={<SearchTripsPage />} />
            <Route path="/trip/:id" element={<SeatSelectionPage />} />
            <Route path="/seat-selection/:id" element={<SeatSelectionPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/booking-confirmation/:id" element={<BookingConfirmationPage />} />
            <Route path="/track-booking" element={<TrackBookingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/about-us" element={<AboutUsPage />} />
            <Route path="/cancellation-policy" element={<PolicyPage type="cancellation" />} />
            <Route path="/terms" element={<PolicyPage type="terms" />} />
            <Route path="/privacy-policy" element={<PolicyPage type="privacy" />} />

            {/* Customer Protected Dashboard */}
            <Route
              path="/my-account"
              element={
                <ProtectedRoute allowedRoles={['customer', 'admin']} redirectTo="/login">
                  <CustomerDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-bookings"
              element={
                <ProtectedRoute allowedRoles={['customer', 'admin']} redirectTo="/login">
                  <CustomerDashboardPage />
                </ProtectedRoute>
              }
            />

            {/* Admin Console */}
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={['admin', 'dispatcher']} redirectTo="/admin/login">
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/bookings"
              element={
                <ProtectedRoute allowedRoles={['admin', 'dispatcher']} redirectTo="/admin/login">
                  <AdminBookingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/routes"
              element={
                <ProtectedRoute allowedRoles={['admin', 'dispatcher']} redirectTo="/admin/login">
                  <AdminRoutesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/schedules"
              element={
                <ProtectedRoute allowedRoles={['admin', 'dispatcher']} redirectTo="/admin/login">
                  <AdminSchedulesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/vehicles"
              element={
                <ProtectedRoute allowedRoles={['admin', 'dispatcher']} redirectTo="/admin/login">
                  <AdminVehiclesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/drivers"
              element={
                <ProtectedRoute allowedRoles={['admin', 'dispatcher']} redirectTo="/admin/login">
                  <AdminDriversPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/customers"
              element={
                <ProtectedRoute allowedRoles={['admin', 'dispatcher']} redirectTo="/admin/login">
                  <AdminCustomersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/payments"
              element={
                <ProtectedRoute allowedRoles={['admin', 'dispatcher']} redirectTo="/admin/login">
                  <AdminPaymentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/refunds"
              element={
                <ProtectedRoute allowedRoles={['admin', 'dispatcher']} redirectTo="/admin/login">
                  <AdminRefundsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute allowedRoles={['admin', 'dispatcher']} redirectTo="/admin/login">
                  <AdminReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute allowedRoles={['admin', 'dispatcher']} redirectTo="/admin/login">
                  <AdminSettingsPage />
                </ProtectedRoute>
              }
            />

            {/* Driver Portal */}
            <Route path="/driver/login" element={<DriverLoginPage />} />
            <Route
              path="/driver/dashboard"
              element={
                <ProtectedRoute allowedRoles={['driver']} redirectTo="/driver/login">
                  <DriverDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/driver/trips"
              element={
                <ProtectedRoute allowedRoles={['driver']} redirectTo="/driver/login">
                  <DriverTripsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/driver/trip/:id"
              element={
                <ProtectedRoute allowedRoles={['driver']} redirectTo="/driver/login">
                  <DriverTripDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/driver/profile"
              element={
                <ProtectedRoute allowedRoles={['driver']} redirectTo="/driver/login">
                  <DriverProfilePage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </MetaProvider>
    </AuthProvider>
  );
}

export default App;
