import React from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Box,
  Calendar,
  Compass,
  Package,
  Radio,
  ShieldAlert,
  Ship,
  ThermometerSnowflake,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuroraData } from "../context/AuroraDataContext";
import { PolarMap } from "../components/PolarMap";

const STATUS_COLORS: Record<string, string> = {
  Registered: "#64748B",
  Packed: "#0EA5E9",
  "Ready for Dispatch": "#06B6D4",
  Dispatched: "#2563EB",
  "In Transit": "#0284C7",
  "Arrived at Station": "#14B8A6",
  Received: "#10B981",
  Damaged: "#F59E0B",
  Missing: "#EF4444",
};

export function DashboardPage() {
  const { data, loading } = useAuroraData();
  const navigate = useNavigate();

  const activeExpeditions = data.expeditions.filter((e) =>
    ["Active", "In Transit", "Mobilizing"].includes(e.status)
  );
  const activePersonnel = data.members.filter((m) =>
    ["Checked In", "In Field", "Assigned"].includes(m.status)
  );
  const pendingShipments = data.shipments.filter((s) =>
    ["Planned", "Loading", "Dispatched", "In Transit", "Delayed"].includes(s.status)
  );
  const openIncidents = data.incidents.filter((i) => i.status !== "Resolved");
  const lowStockItems = data.inventory.filter((i) => i.quantity <= i.min_stock_level);
  const overdueMovements = data.movements.filter((m) => m.status === "Overdue");

  // Cargo status breakdown for Pie chart
  const cargoStatusCounts = Object.entries(
    data.cargo.reduce((acc: Record<string, number>, c) => {
      acc[c.status] = (acc[c.status] || 0) + 1;
      return acc;
    }, {})
  ).map(([name, value]) => ({ name, value }));

  // Station inventory readiness for Bar chart
  const stationReadiness = data.stations
    .filter((s) => s.region !== "Logistics Hub")
    .map((st) => {
      const items = data.inventory.filter((i) => i.station_id === st.id);
      const healthy = items.filter((i) => i.quantity > i.min_stock_level).length;
      const low = items.length - healthy;
      return {
        name: st.code,
        Healthy: healthy,
        LowStock: low,
      };
    });

  // Upcoming calendar milestones across expeditions
  const calendarMilestones = data.expeditions.flatMap((exp) =>
    (exp.milestones_json || []).map((m: any) => ({
      expedition: exp.code,
      title: m.title,
      date: m.target_date,
      completed: m.completed,
    }))
  );

  if (loading && data.stations.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-500">
        Loading Polar Command Telemetry...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0A192F]">
            Expedition Command Centre
          </h1>
          <p className="text-sm text-slate-500">
            Real-time polar operational overview across Antarctic, Arctic, and staging hubs
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => navigate("/cargo")}
            className="rounded-xl bg-[#0A192F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132B4D]"
          >
            + Register / Scan Cargo
          </button>
          <button
            onClick={() => navigate("/emergency")}
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            Emergency Command ({openIncidents.length})
          </button>
        </div>
      </div>

      {/* Critical Alert Banner */}
      {(openIncidents.some((i) => i.severity === "Critical") || overdueMovements.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-300 bg-red-50 px-5 py-3.5 text-red-900">
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-5 w-5 shrink-0 text-red-600" />
            <div className="text-sm">
              <strong>Active Polar Safety Alert:</strong> {openIncidents.length} unresolved incident(s) and{" "}
              {overdueMovements.length} overdue field movement(s) require command attention.
            </div>
          </div>
          <button
            onClick={() => navigate("/emergency")}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
          >
            Open Emergency Centre
          </button>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          title="Active Expeditions"
          value={activeExpeditions.length}
          subtitle={`${data.expeditions.length} total campaigns`}
          icon={Compass}
          accent="text-cyan-600 bg-cyan-50"
          onClick={() => navigate("/expeditions")}
        />
        <KpiCard
          title="Current Personnel"
          value={activePersonnel.length}
          subtitle={`${data.members.filter((m) => m.status === "In Field").length} in field`}
          icon={Users}
          accent="text-blue-600 bg-blue-50"
          onClick={() => navigate("/personnel")}
        />
        <KpiCard
          title="Registered Cargo"
          value={data.cargo.length}
          subtitle={`${data.cargo.filter((c) => c.status === "Missing" || c.status === "Damaged").length} flagged`}
          icon={Package}
          accent="text-indigo-600 bg-indigo-50"
          onClick={() => navigate("/cargo")}
        />
        <KpiCard
          title="Pending Shipments"
          value={pendingShipments.length}
          subtitle={`${data.shipments.filter((s) => s.status === "Delayed").length} delayed`}
          icon={Ship}
          accent="text-amber-600 bg-amber-50"
          onClick={() => navigate("/logistics")}
        />
        <KpiCard
          title="Low-Stock Alerts"
          value={lowStockItems.length}
          subtitle={`${data.resupply.filter((r) => r.status === "Pending").length} pending resupply`}
          icon={Box}
          accent="text-orange-600 bg-orange-50"
          onClick={() => navigate("/inventory")}
        />
        <KpiCard
          title="Active Emergencies"
          value={openIncidents.length}
          subtitle={`${openIncidents.filter((i) => i.severity === "Critical").length} critical SOS`}
          icon={AlertTriangle}
          accent="text-red-600 bg-red-50"
          onClick={() => navigate("/emergency")}
        />
      </div>

      {/* Polar Station Telemetry */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {data.stations
          .filter((s) => s.region !== "Logistics Hub")
          .map((st) => (
            <div
              key={st.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="inline-block rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                    {st.code} • {st.region.toUpperCase()}
                  </span>
                  <h3 className="mt-1.5 font-semibold text-slate-900">{st.name}</h3>
                </div>
                <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <Radio className="h-3 w-3" /> {st.status}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <div className="flex items-center gap-1 text-slate-400">
                    <ThermometerSnowflake className="h-3.5 w-3.5 text-cyan-600" /> Ambient
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-slate-800">
                    {st.temperature_c}°C
                  </div>
                  <div className="text-[11px] text-slate-500">{st.weather_summary}</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <div className="text-slate-400">Comms &amp; Occupancy</div>
                  <div className="mt-1 text-xs font-semibold text-slate-800">
                    {st.comms_status}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Occupancy: {st.current_occupancy ?? 0} / {st.capacity_personnel} pax
                  </div>
                </div>
              </div>
            </div>
          ))}
      </div>

      {/* Map + Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#0A192F]">
              Polar Stations, Logistics Corridors &amp; Field Positions
            </h2>
            <span className="text-xs text-slate-400">Simulated / Manual Relay Coordinates</span>
          </div>
          <PolarMap
            stations={data.stations}
            shipments={data.shipments}
            movements={data.movements}
            incidents={data.incidents}
            heightClass="h-80"
          />
        </div>

        <div className="grid gap-6 xl:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="font-display mb-3 text-base font-bold text-[#0A192F]">
              Cargo Pipeline Status
            </h2>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={cargoStatusCounts}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={38}
                    outerRadius={66}
                    paddingAngle={2}
                  >
                    {cargoStatusCounts.map((entry) => (
                      <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || "#0EA5E9"} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap justify-center gap-2 text-[11px]">
              {cargoStatusCounts.map((c) => (
                <span key={c.name} className="flex items-center gap-1 text-slate-600">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: STATUS_COLORS[c.name] || "#0EA5E9" }}
                  />
                  {c.name} ({c.value})
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="font-display mb-3 text-base font-bold text-[#0A192F]">
              Station Inventory Health
            </h2>
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stationReadiness}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="Healthy" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="LowStock" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activities & Expedition Calendar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="font-display mb-3 text-base font-bold text-[#0A192F]">
            Recent Operational Activities
          </h2>
          <div className="space-y-2.5">
            {data.notifications.slice(0, 5).map((n) => (
              <div
                key={n.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-800">{n.title}</div>
                  <div className="mt-0.5 text-slate-500">{n.message}</div>
                </div>
                <span className="shrink-0 rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                  {n.module}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display flex items-center gap-2 text-base font-bold text-[#0A192F]">
              <Calendar className="h-4 w-4 text-cyan-600" /> Expedition Milestone Calendar
            </h2>
            <button
              onClick={() => navigate("/expeditions")}
              className="text-xs font-semibold text-cyan-700 hover:underline"
            >
              Manage Plans
            </button>
          </div>
          <div className="space-y-2">
            {calendarMilestones.slice(0, 6).map((m, idx) => (
              <div
                key={`${m.expedition}-${idx}`}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs"
              >
                <div>
                  <span className="font-mono text-[10px] font-bold text-cyan-700">
                    {m.expedition}
                  </span>
                  <div className="font-medium text-slate-800">{m.title}</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-[11px] text-slate-500">{m.date}</div>
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      m.completed
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-blue-100 text-blue-700"
                    }`}
                  >
                    {m.completed ? "Completed" : "Scheduled"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent,
  onClick,
}: {
  title: string;
  value: number;
  subtitle: string;
  icon: React.ElementType;
  accent: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-cyan-400 hover:shadow-md"
    >
      <div className="flex w-full items-center justify-between">
        <span className="text-xs font-medium text-slate-500">{title}</span>
        <span className={`rounded-lg p-2 ${accent}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-3 font-display text-2xl font-bold text-[#0A192F]">{value}</div>
      <div className="mt-0.5 text-[11px] text-slate-400">{subtitle}</div>
    </button>
  );
}
