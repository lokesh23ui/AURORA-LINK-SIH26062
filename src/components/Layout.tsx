import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Bell,
  Box,
  Compass,
  Download,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  Menu,
  Navigation,
  Package,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Ship,
  Users,
  Wifi,
  WifiOff,
  Wrench,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useAuroraData } from "../context/AuroraDataContext";
import { apiFetch } from "../lib/apiClient";

export function Layout() {
  const { user, logout, can } = useAuth();
  const {
    data,
    isOnline,
    simulatedOffline,
    setSimulatedOffline,
    queue,
    syncMeta,
    syncing,
    syncNow,
    toast,
    refreshData,
  } = useAuroraData();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const unreadNotifs = data.notifications.filter((n) => !n.is_read);
  const openEmergencies = data.incidents.filter((i) => i.status !== "Resolved").length;
  const pendingQueueCount = queue.length;
  const conflictCount = queue.filter((q) => q.status === "conflict").length;

  const markNotifRead = async (id: number) => {
    if (!isOnline) return;
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: "PATCH" });
      await refreshData();
    } catch {
      // ignore
    }
  };

  const navItems = [
    { to: "/", label: "Command Centre", icon: LayoutDashboard, perm: "dashboard:view" },
    { to: "/expeditions", label: "Expedition Planning", icon: Compass, perm: "expeditions:view" },
    { to: "/cargo", label: "Smart Cargo & QR", icon: Package, perm: "cargo:view" },
    { to: "/assets", label: "Asset Management", icon: Wrench, perm: "assets:view" },
    { to: "/inventory", label: "Station Inventory", icon: Box, perm: "inventory:view" },
    { to: "/personnel", label: "Personnel Roster", icon: Users, perm: "personnel:view" },
    { to: "/movements", label: "Field Movements", icon: Navigation, perm: "movements:view" },
    {
      to: "/emergency",
      label: "Emergency Centre",
      icon: ShieldAlert,
      perm: "emergency:view",
      badge: openEmergencies > 0 ? openEmergencies : undefined,
      badgeColor: "bg-red-500 text-white",
    },
    { to: "/logistics", label: "Logistics & Ships", icon: Ship, perm: "logistics:view" },
    { to: "/reports", label: "Reports & Analytics", icon: FileBarChart2, perm: "reports:view" },
    {
      to: "/sync",
      label: "Offline & Sync Queue",
      icon: Activity,
      perm: "dashboard:view",
      badge: pendingQueueCount > 0 ? pendingQueueCount : undefined,
      badgeColor: conflictCount > 0 ? "bg-amber-500 text-slate-950" : "bg-cyan-500 text-slate-950",
    },
  ];

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Deep Navy Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-68 flex-col bg-[#071324] text-slate-100 transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
          <div className="flex items-center gap-3">
            <img src="/aurora-icon.svg" alt="AURORA-LINK" className="h-9 w-9 rounded-lg" />
            <div>
              <div className="font-display text-base font-bold tracking-wide text-white">
                AURORA-LINK
              </div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-cyan-400">
                MoES • NCPOR • SIH26062
              </div>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems
            .filter((item) => can(item.perm))
            .map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                      isActive
                        ? "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/30"
                        : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                    }`
                  }
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${item.badgeColor}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}

          {can("users:manage") && (
            <NavLink
              to="/admin"
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `mt-2 flex items-center gap-3 rounded-xl border-t border-slate-800/80 px-3.5 pt-3.5 pb-2.5 text-sm font-medium transition ${
                  isActive
                    ? "text-cyan-300"
                    : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                }`
              }
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Admin & Audit Logs</span>
            </NavLink>
          )}
        </nav>

        {/* User Footer */}
        <div className="border-t border-slate-800/80 p-4">
          <div className="rounded-xl bg-slate-900/80 p-3">
            <div className="text-xs font-semibold text-white">{user?.fullName}</div>
            <div className="mt-0.5 text-[11px] font-medium text-cyan-400">
              {user?.roleDisplayName}
            </div>
            {user?.stationName && (
              <div className="mt-0.5 text-[10px] text-slate-400">{user.stationName}</div>
            )}
          </div>
          <button
            onClick={handleLogout}
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Operational Bar */}
        <header className="no-print sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-xs lg:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Online / Offline Link Indicator */}
            <div
              className={`flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
                isOnline
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                  : "bg-amber-50 text-amber-800 ring-1 ring-amber-300"
              }`}
            >
              {isOnline ? (
                <>
                  <Wifi className="h-3.5 w-3.5" />
                  <span>Satellite Link Online</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5" />
                  <span>
                    {simulatedOffline ? "Field Blackout (Simulated Offline)" : "Offline Field Mode"}
                  </span>
                </>
              )}
            </div>

            {/* Simulated Field Blackout Toggle for easy testing */}
            <button
              onClick={() => setSimulatedOffline(!simulatedOffline)}
              className={`hidden rounded-full px-2.5 py-1 text-[11px] font-medium transition sm:inline-flex ${
                simulatedOffline
                  ? "bg-amber-600 text-white hover:bg-amber-700"
                  : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
              title="Toggle offline field blackout mode to test IndexedDB queuing"
            >
              {simulatedOffline ? "Restore Link" : "Simulate Blackout"}
            </button>

            <span className="hidden text-[11px] text-slate-400 xl:inline">
              Last Sync:{" "}
              {syncMeta.lastSyncedAt
                ? new Date(syncMeta.lastSyncedAt).toLocaleTimeString()
                : "Pending"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Sync Now / Queue Pill */}
            <button
              onClick={() => (pendingQueueCount > 0 && isOnline ? syncNow() : navigate("/sync"))}
              disabled={syncing}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                conflictCount > 0
                  ? "bg-red-100 text-red-800 hover:bg-red-200"
                  : pendingQueueCount > 0
                    ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
              <span>
                {syncing
                  ? "Syncing..."
                  : pendingQueueCount > 0
                    ? `Sync Queue (${pendingQueueCount})`
                    : "Synced"}
              </span>
            </button>

            {/* PWA Install Button */}
            {installPrompt && (
              <button
                onClick={handleInstallPwa}
                className="hidden items-center gap-1.5 rounded-lg bg-[#0A192F] px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-[#132B4D] sm:inline-flex"
              >
                <Download className="h-3.5 w-3.5" /> Install App
              </button>
            )}

            {/* Quick SOS Button */}
            {can("emergency:write") && (
              <button
                onClick={() => navigate("/emergency?sos=1")}
                className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-red-700"
              >
                <AlertTriangle className="h-3.5 w-3.5" /> SOS
              </button>
            )}

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifs.length > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">
                    {unreadNotifs.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold text-slate-800">
                      Operational Alerts ({unreadNotifs.length} unread)
                    </span>
                    <button
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-400 hover:text-slate-600"
                    >
                      Close
                    </button>
                  </div>
                  <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                    {data.notifications.slice(0, 8).map((n) => (
                      <div
                        key={n.id}
                        onClick={() => markNotifRead(n.id)}
                        className={`cursor-pointer rounded-xl p-2.5 text-xs transition ${
                          n.is_read ? "bg-slate-50 text-slate-500" : "bg-cyan-50/70 text-slate-800"
                        }`}
                      >
                        <div className="flex items-center justify-between font-semibold">
                          <span>{n.title}</span>
                          <span className="text-[10px] uppercase text-cyan-700">{n.module}</span>
                        </div>
                        <p className="mt-0.5 text-[11px]">{n.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Demo Mode Banner */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-cyan-100 bg-cyan-50/70 px-4 py-1.5 text-[11px] text-cyan-900 lg:px-6">
          <span>
            <strong>SIMULATED DEMO ENVIRONMENT:</strong> Records marked <code className="font-mono">[DEMO]</code> represent synthetic MoES / NCPOR polar expedition scenarios for SIH26062 evaluation.
          </span>
          <span className="font-mono text-[10px] text-cyan-700">
            Client: {syncMeta.clientId} • Status: {syncMeta.lastSyncStatus.toUpperCase()}
          </span>
        </div>

        {/* Toast Notification */}
        {toast && (
          <div className="fixed top-16 right-4 z-50 max-w-sm rounded-xl border border-slate-200 bg-[#0A192F] px-4 py-3 text-sm text-white shadow-2xl">
            <div className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  toast.type === "error"
                    ? "bg-red-400"
                    : toast.type === "warning"
                      ? "bg-amber-400"
                      : toast.type === "success"
                        ? "bg-emerald-400"
                        : "bg-cyan-400"
                }`}
              />
              <span>{toast.text}</span>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
