import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AuroraDataProvider } from "./context/AuroraDataContext";
import { Layout } from "./components/Layout";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ExpeditionsPage } from "./pages/ExpeditionsPage";
import { CargoPage } from "./pages/CargoPage";
import { AssetsPage } from "./pages/AssetsPage";
import { InventoryPage } from "./pages/InventoryPage";
import { PersonnelPage } from "./pages/PersonnelPage";
import { MovementsPage } from "./pages/MovementsPage";
import { EmergencyPage } from "./pages/EmergencyPage";
import { LogisticsPage } from "./pages/LogisticsPage";
import { ReportsPage } from "./pages/ReportsPage";
import { SyncQueuePage } from "./pages/SyncQueuePage";
import { AdminPage } from "./pages/AdminPage";
import { PublicTrackPage } from "./pages/PublicTrackPage";

function ProtectedRoute({
  children,
  permission,
}: {
  children: React.ReactNode;
  permission?: string;
}) {
  const { user, loading, can } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#071324] text-sm text-cyan-200">
        Restoring AURORA-LINK Session...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (permission && !can(permission)) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
        Access Restricted: Your role ({user.roleDisplayName}) does not have permission{" "}
        <code className="font-mono">{permission}</code>.
      </div>
    );
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <AuroraDataProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/track/:trackingId" element={<PublicTrackPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="expeditions" element={<ExpeditionsPage />} />
              <Route path="cargo" element={<CargoPage />} />
              <Route path="assets" element={<AssetsPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="personnel" element={<PersonnelPage />} />
              <Route path="movements" element={<MovementsPage />} />
              <Route path="emergency" element={<EmergencyPage />} />
              <Route path="logistics" element={<LogisticsPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="sync" element={<SyncQueuePage />} />
              <Route
                path="admin"
                element={
                  <ProtectedRoute permission="users:manage">
                    <AdminPage />
                  </ProtectedRoute>
                }
              />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuroraDataProvider>
    </AuthProvider>
  );
}
