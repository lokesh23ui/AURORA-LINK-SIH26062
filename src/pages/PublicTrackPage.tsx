import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Lock,
  MapPin,
  Package,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Truck,
  WifiOff,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useAuroraData } from "../context/AuroraDataContext";
import { apiFetch } from "../lib/apiClient";
import { CargoTrackMap } from "../components/CargoTrackMap";
import { DamageReportModal, type EvidenceDraft } from "../components/DamageReportModal";
import { QrCodeModal } from "../components/QrCodeModal";
import { ActionButton } from "../components/ActionButton";
import type {
  CargoCondition,
  CargoDamageReport,
  CargoEvidenceItem,
  CargoException,
  CargoStatus,
  CargoTrackingEvent,
} from "../types/aurora";

export function getStatusBadgeStyle(status: string) {
  switch (status) {
    case "Received":
      return "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300";
    case "In Transit":
    case "Dispatched":
    case "At Transit Hub":
    case "Arrived at Destination":
    case "Arrived at Station":
      return "bg-blue-100 text-blue-800 ring-1 ring-blue-300";
    case "Delayed":
    case "Customs / Inspection":
      return "bg-amber-100 text-amber-900 ring-1 ring-amber-300";
    case "Damaged":
      return "bg-orange-100 text-orange-900 ring-1 ring-orange-300";
    case "Missing":
      return "bg-red-100 text-red-800 ring-1 ring-red-300";
    default:
      return "bg-slate-100 text-slate-700 ring-1 ring-slate-300";
  }
}

export function getConditionBadgeStyle(condition: string) {
  if (condition === "Good") return "bg-emerald-100 text-emerald-800";
  if (condition === "Under Inspection") return "bg-amber-100 text-amber-900";
  if (condition === "Unknown") return "bg-slate-100 text-slate-700";
  return "bg-orange-100 text-orange-900 ring-1 ring-orange-300";
}

const LOGISTICS_ACTIONS: Array<{
  label: string;
  status: CargoStatus;
  eventName: string;
  condition?: CargoCondition;
}> = [
  { label: "Confirm Registration", status: "Registered", eventName: "Registration Confirmed" },
  { label: "Mark as Packed", status: "Packed", eventName: "Cargo Packed & Sealed" },
  { label: "Ready for Dispatch", status: "Ready for Dispatch", eventName: "Cleared & Ready for Dispatch" },
  { label: "Confirm Dispatch", status: "Dispatched", eventName: "Dispatched from Facility" },
  { label: "Update Transit Checkpoint", status: "In Transit", eventName: "Transit Checkpoint Scanned" },
  { label: "At Transit Hub", status: "At Transit Hub", eventName: "Arrived at Polar Transit Hub" },
  { label: "Customs / Inspection", status: "Customs / Inspection", eventName: "Customs / QA Inspection", condition: "Under Inspection" },
  { label: "Confirm Arrival", status: "Arrived at Destination", eventName: "Arrived at Destination Station" },
  { label: "Mark Received", status: "Received", eventName: "Received & Verified by Station" },
  { label: "Flag Delayed", status: "Delayed", eventName: "Shipment Delay Reported" },
  { label: "Report Missing", status: "Missing", eventName: "Missing Package Exception Reported" },
];

export function PublicTrackPage() {
  const { trackingId } = useParams<{ trackingId: string }>();
  const navigate = useNavigate();
  const { user, can } = useAuth();
  const { data: offlineData, isOnline, mutateOrQueue, notify } = useAuroraData();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [trackData, setTrackData] = useState<any>(null);

  const [actionModal, setActionModal] = useState<{
    label: string;
    status: CargoStatus;
    eventName: string;
    condition?: CargoCondition;
  } | null>(null);
  const [cpLocation, setCpLocation] = useState("");
  const [cpFacility, setCpFacility] = useState("");
  const [cpCondition, setCpCondition] = useState<CargoCondition>("Good");
  const [cpNotes, setCpNotes] = useState("");
  const [submittingCp, setSubmittingCp] = useState(false);

  const [damageModalOpen, setDamageModalOpen] = useState(false);
  const [resolveTarget, setResolveTarget] = useState<CargoDamageReport | null>(null);
  const [resolveNotes, setResolveNotes] = useState("Inspected contents; protective repacking complete.");
  const [resolveNextCondition, setResolveNextCondition] = useState<CargoCondition>("Good");
  const [resolveNextStatus, setResolveNextStatus] = useState<CargoStatus>("Ready for Dispatch");
  const [submittingResolve, setSubmittingResolve] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  const loadTracking = useCallback(async () => {
    if (!trackingId) return;
    setLoading(true);
    setError(null);

    // Offline fallback if authenticated & cached in IndexedDB
    if (!isOnline && user) {
      const found = offlineData.cargo.find(
        (c) =>
          c.tracking_token === trackingId ||
          c.cargo_code.toUpperCase() === trackingId.toUpperCase()
      );
      if (found) {
        const events = (offlineData.cargoTrackingEvents || []).filter(
          (e: any) => e.cargo_id === found.id
        );
        const dmg = (offlineData.cargoDamageReports || []).filter(
          (d: any) => d.cargo_id === found.id
        );
        const exc = (offlineData.cargoExceptions || []).filter(
          (x: any) => x.cargo_id === found.id
        );
        setTrackData({
          accessLevel: "authenticated-offline",
          package: found,
          timeline: events,
          damageReports: dmg,
          exceptions: exc,
          evidence: [],
          locations: [],
          checkpoints: [],
        });
        setLoading(false);
        return;
      }
    }

    try {
      const endpoint = user
        ? `/api/cargo/track/${encodeURIComponent(trackingId)}?recordScan=1`
        : `/api/public/track/${encodeURIComponent(trackingId)}`;
      const res = await apiFetch(endpoint);
      setTrackData(res);
    } catch (err: any) {
      // Secondary fallback to offline cache if signed in
      if (user) {
        const found = offlineData.cargo.find(
          (c) =>
            c.tracking_token === trackingId ||
            c.cargo_code.toUpperCase() === trackingId.toUpperCase()
        );
        if (found) {
          setTrackData({
            accessLevel: "authenticated-offline",
            package: found,
            timeline: (offlineData.cargoTrackingEvents || []).filter((e: any) => e.cargo_id === found.id),
            damageReports: (offlineData.cargoDamageReports || []).filter((d: any) => d.cargo_id === found.id),
            exceptions: (offlineData.cargoExceptions || []).filter((x: any) => x.cargo_id === found.id),
            evidence: [],
            locations: [],
            checkpoints: [],
          });
          setLoading(false);
          return;
        }
      }
      setError(err?.message || "Package tracking record could not be found.");
    } finally {
      setLoading(false);
    }
  }, [trackingId, user, isOnline, offlineData]);

  useEffect(() => {
    loadTracking();
  }, [loadTracking]);

  const handleCheckpointSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal || !trackData?.package?.id) return;
    const pkg = trackData.package;
    const eventTs = new Date().toISOString();
    setSubmittingCp(true);

    try {
      await mutateOrQueue({
        entityType: "cargo_checkpoint",
        entityId: pkg.id,
        operation: "UPDATE",
        baseVersion: pkg.version,
        summary: `${pkg.cargo_code}: ${actionModal.eventName} @ ${cpLocation}`,
        apiPath: `/api/cargo/${pkg.id}/checkpoint`,
        method: "POST",
        payload: {
          status: actionModal.status,
          condition: cpCondition,
          event_name: actionModal.eventName,
          location_name: cpLocation,
          facility_name: cpFacility,
          notes: cpNotes,
          event_timestamp: eventTs,
          scan_method: "App QR Scanner",
        },
        optimisticUpdate: (prev) => ({
          ...prev,
          cargo: prev.cargo.map((c) =>
            c.id === pkg.id
              ? {
                  ...c,
                  status: actionModal.status,
                  condition: cpCondition,
                  current_location: cpLocation,
                  current_facility: cpFacility,
                  last_scanned_at: eventTs,
                }
              : c
          ),
          cargoTrackingEvents: [
            {
              id: -Date.now(),
              cargo_id: pkg.id,
              event_name: actionModal.eventName,
              status_after: actionModal.status,
              condition_after: cpCondition,
              location_name: cpLocation,
              facility_name: cpFacility,
              is_simulated_location: true,
              updated_by: user?.username || "operator",
              notes: cpNotes,
              is_public: true,
              event_timestamp: eventTs,
            },
            ...(prev.cargoTrackingEvents || []),
          ],
        }),
      });
      notify(`Updated ${pkg.cargo_code}: ${actionModal.eventName}`, "success");
      setActionModal(null);
      await loadTracking();
    } catch (err: any) {
      notify(err?.message || "Failed to update checkpoint", "error");
    } finally {
      setSubmittingCp(false);
    }
  };

  const handleDamageSubmit = async (payload: {
    damage_category: string;
    severity: "Critical" | "High" | "Medium" | "Low";
    description: string;
    reported_location: string;
    reported_at: string;
    inspection_notes: string;
    evidence: EvidenceDraft[];
  }) => {
    const pkg = trackData?.package;
    if (!pkg?.id) return;
    await mutateOrQueue({
      entityType: "cargo_damage",
      entityId: pkg.id,
      operation: "UPDATE",
      baseVersion: pkg.version,
      summary: `Damage Report (${pkg.cargo_code}): ${payload.damage_category}`,
      apiPath: `/api/cargo/${pkg.id}/damage`,
      method: "POST",
      payload,
      optimisticUpdate: (prev) => ({
        ...prev,
        cargo: prev.cargo.map((c) =>
          c.id === pkg.id
            ? {
                ...c,
                status: "Damaged",
                condition: payload.damage_category as CargoCondition,
                current_location: payload.reported_location,
              }
            : c
        ),
      }),
    });
    notify(`Damage alert broadcast for ${pkg.cargo_code}`, "warning");
    setDamageModalOpen(false);
    await loadTracking();
  };

  const handleResolveDamage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolveTarget || !trackData?.package?.id) return;
    setSubmittingResolve(true);
    try {
      await apiFetch(`/api/cargo/${trackData.package.id}/damage/${resolveTarget.id}/resolve`, {
        method: "POST",
        body: JSON.stringify({
          resolution_notes: resolveNotes,
          next_condition: resolveNextCondition,
          next_status: resolveNextStatus,
        }),
      });
      notify("Damage inspection recorded & resolved", "success");
      setResolveTarget(null);
      await loadTracking();
    } catch (err: any) {
      notify(err?.message || "Failed to resolve damage report", "error");
    } finally {
      setSubmittingResolve(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#071324] text-sm text-cyan-200">
        Resolving AURORA-LINK Package Identity...
      </div>
    );
  }

  if (error || !trackData?.package) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 p-6">
        <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-8 text-center shadow-lg">
          <AlertTriangle className="mx-auto h-10 w-10 text-red-500" />
          <h1 className="mt-3 font-display text-xl font-bold text-slate-900">
            Package Not Found
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {error || `No cargo record matched tracking identifier "${trackingId}".`}
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <button
              onClick={() => navigate(user ? "/cargo" : "/login")}
              className="rounded-xl bg-[#0A192F] px-4 py-2 text-xs font-semibold text-white"
            >
              {user ? "Back to Smart Cargo" : "Sign In to AURORA-LINK"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const pkg = trackData.package;
  const isAuthed = Boolean(user);
  const timeline: CargoTrackingEvent[] = trackData.timeline || [];
  const damageList: CargoDamageReport[] = isAuthed
    ? trackData.damageReports || []
    : trackData.damageAlerts || [];
  const openDamages = damageList.filter((d) => d.resolution_status !== "Resolved");
  const evidence: CargoEvidenceItem[] = trackData.evidence || [];
  const exceptions: CargoException[] = trackData.exceptions || [];
  const isDamaged =
    pkg.status === "Damaged" ||
    pkg.condition !== "Good" ||
    openDamages.length > 0;

  // Build Map Points
  const mapPoints: Array<{
    label: string;
    sublabel?: string;
    lat: number;
    lng: number;
    kind: "origin" | "completed" | "current" | "pending" | "destination" | "damaged";
  }> = [];

  if (Number.isFinite(pkg.origin_lat) && Number.isFinite(pkg.origin_lng)) {
    mapPoints.push({
      label: `Origin: ${pkg.origin_name}`,
      sublabel: "Shipment Origin",
      lat: pkg.origin_lat,
      lng: pkg.origin_lng,
      kind: "origin",
    });
  }
  (trackData.checkpoints || []).forEach((cp: any) => {
    if (Number.isFinite(cp.latitude) && Number.isFinite(cp.longitude)) {
      mapPoints.push({
        label: cp.checkpoint_name,
        sublabel: `${cp.facility_name} (${cp.status})`,
        lat: cp.latitude,
        lng: cp.longitude,
        kind: cp.status === "Completed" ? "completed" : cp.status === "Current" ? "current" : "pending",
      });
    }
  });
  timeline.forEach((ev, idx) => {
    if (Number.isFinite(ev.latitude) && Number.isFinite(ev.longitude)) {
      mapPoints.push({
        label: ev.location_name,
        sublabel: ev.event_name,
        lat: ev.latitude!,
        lng: ev.longitude!,
        kind: idx === 0 ? (isDamaged ? "damaged" : "current") : "completed",
      });
    }
  });
  if (Number.isFinite(pkg.destination_lat) && Number.isFinite(pkg.destination_lng)) {
    mapPoints.push({
      label: `Destination: ${pkg.destination_name}`,
      sublabel: pkg.status === "Received" ? "Delivered" : "Target Station",
      lat: pkg.destination_lat,
      lng: pkg.destination_lng,
      kind: "destination",
    });
  }

  return (
    <div className="min-h-screen bg-slate-100 pb-12">
      {/* Top Banner */}
      <header className="bg-[#071324] px-4 py-4 text-white shadow-md lg:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/aurora-icon.svg" alt="AURORA-LINK" className="h-9 w-9 rounded-lg" />
            <div>
              <div className="font-display text-base font-bold tracking-wide">
                AURORA-LINK SMART PACKAGE TRACEABILITY
              </div>
              <div className="text-[11px] text-cyan-300">
                MoES / NCPOR Polar Logistics • Digital Cargo Identity
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!isOnline && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-200">
                <WifiOff className="h-3.5 w-3.5" /> Offline Cache View
              </span>
            )}
            {isAuthed ? (
              <>
                <button
                  onClick={() => setQrOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/10"
                >
                  <QrCode className="h-3.5 w-3.5" /> Printable Label
                </button>
                <Link
                  to="/cargo"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-700"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Cargo Console
                </Link>
              </>
            ) : (
              <Link
                to={`/login?redirect=${encodeURIComponent(`/track/${trackingId}`)}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-700"
              >
                <Lock className="h-3.5 w-3.5" /> Operator Sign-In
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto mt-6 max-w-6xl space-y-6 px-4 lg:px-8">
        {/* Public Scope Notice */}
        {!isAuthed && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-xs">
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-cyan-600" />
              <strong>Public QR Tracking View:</strong> Internal operator identities, confidential notes, and evidence attachments are protected. Sign in as authorized logistics personnel to manage checkpoints.
            </span>
          </div>
        )}

        {/* Prominent Damage Alert Banner */}
        {isDamaged && (
          <div className="rounded-2xl border-2 border-orange-400 bg-orange-50 p-5 text-orange-950 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-orange-600" />
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-orange-700">
                    &lt;Damage Alert&gt; • Condition Warning
                  </div>
                  <h2 className="mt-0.5 font-display text-lg font-bold">
                    Status: {pkg.status.toUpperCase()} — {pkg.cargo_code} ({pkg.title})
                  </h2>
                  <div className="mt-1 text-xs">
                    <strong>Condition:</strong> {pkg.condition} • <strong>Location:</strong>{" "}
                    {openDamages[0]?.reported_location || pkg.current_location}
                    {openDamages[0] && (
                      <>
                        {" "}
                        • <strong>Severity:</strong> {openDamages[0].severity}
                      </>
                    )}
                  </div>
                  <div className="mt-1.5 inline-block rounded bg-orange-200/70 px-2.5 py-1 text-xs font-bold text-orange-950">
                    Action Required: Authorized inspection &amp; recorded resolution required before dispatch.
                  </div>
                </div>
              </div>
              {isAuthed && can("cargo:write") && openDamages[0] && (
                <button
                  onClick={() => setResolveTarget(openDamages[0])}
                  className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                >
                  Inspect &amp; Resolve Damage
                </button>
              )}
            </div>
          </div>
        )}

        {/* A. Package Identity & B. Status & C. Location */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-[#0A192F] px-2.5 py-1 font-mono text-xs font-bold text-cyan-300">
                    {pkg.cargo_code}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                    QR ID: {pkg.tracking_token}
                  </span>
                </div>
                <h1 className="mt-2 font-display text-2xl font-bold text-[#0A192F]">
                  {pkg.title}
                </h1>
                <p className="text-xs text-slate-500">
                  {pkg.category} {pkg.shipment_code ? `• Shipment ${pkg.shipment_code}` : ""}
                </p>
              </div>
              <div className="text-right">
                <span className={`inline-block rounded-full px-3.5 py-1.5 text-xs font-bold ${getStatusBadgeStyle(pkg.status)}`}>
                  {pkg.status}
                </span>
                <div className="mt-1.5">
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getConditionBadgeStyle(pkg.condition)}`}>
                    Condition: {pkg.condition}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="text-slate-400">Weight / Volume</div>
                <div className="mt-0.5 font-mono font-bold text-slate-900">
                  {pkg.weight_kg} kg {pkg.volume_m3 ? `(${pkg.volume_m3} m³)` : ""}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="text-slate-400">Priority Level</div>
                <div className="mt-0.5 font-bold text-slate-900">{pkg.priority}</div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="text-slate-400">Handling Flags</div>
                <div className="mt-0.5 font-semibold text-slate-800">
                  {pkg.is_fragile ? "FRAGILE • " : ""}
                  {pkg.hazmat_class !== "None" ? pkg.hazmat_class : pkg.temperature_req}
                </div>
              </div>
            </div>

            {isAuthed && pkg.notes && (
              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <strong>Internal Cargo Notes:</strong> {pkg.notes}
              </div>
            )}
          </div>

          {/* C. Current Location & Route Progression */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
            <h2 className="font-display flex items-center gap-2 text-base font-bold text-[#0A192F]">
              <MapPin className="h-4 w-4 text-cyan-600" /> Current Location &amp; Routing
            </h2>

            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded-xl border border-cyan-100 bg-cyan-50/60 p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-800">
                  Current Location (Checkpoint Reported)
                </div>
                <div className="mt-0.5 text-sm font-bold text-slate-900">{pkg.current_location}</div>
                <div className="text-slate-600">{pkg.current_facility || "Polar Logistics Facility"}</div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <div className="text-slate-400">Origin</div>
                  <div className="font-semibold text-slate-800">{pkg.origin_name || "NCPOR Goa"}</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <div className="text-slate-400">Final Destination</div>
                  <div className="font-semibold text-slate-800">{pkg.destination_name || "Polar Station"}</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <div className="text-slate-400">Last Known Location</div>
                  <div className="font-medium text-slate-700">{pkg.last_known_location || "—"}</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <div className="text-slate-400">Expected Arrival</div>
                  <div className="font-mono font-medium text-slate-700">
                    {pkg.expected_arrival_date ? String(pkg.expected_arrival_date).slice(0, 10) : "TBD"}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" /> Last Scanned:{" "}
                  {pkg.last_scanned_at ? new Date(pkg.last_scanned_at).toLocaleString() : new Date(pkg.updated_at).toLocaleString()}
                </span>
                {isAuthed && pkg.last_scanned_by && (
                  <span>By: <strong>{pkg.last_scanned_by}</strong></span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* G. Logistics Personnel Scanning Workflow (Authenticated cargo:write ONLY) */}
        {isAuthed && can("cargo:write") && (
          <div className="rounded-2xl border border-cyan-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display flex items-center gap-2 text-base font-bold text-[#0A192F]">
                <ClipboardCheck className="h-5 w-5 text-cyan-600" /> Logistics Personnel Scanning Actions
              </h2>
              <ActionButton
                variant="warning"
                icon={<AlertTriangle className="h-3.5 w-3.5" />}
                onClick={() => setDamageModalOpen(true)}
                className="rounded-xl px-3.5 py-2 text-xs font-bold"
              >
                Report Damage + Photo Evidence
              </ActionButton>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {LOGISTICS_ACTIONS.map((act) => (
                <button
                  key={act.label}
                  onClick={() => {
                    setActionModal(act);
                    setCpLocation(pkg.current_location || "");
                    setCpFacility(pkg.current_facility || "");
                    setCpCondition(act.condition || (pkg.condition as CargoCondition) || "Good");
                    setCpNotes(`${act.eventName}`);
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    act.status === "Missing"
                      ? "border border-red-300 bg-red-50 text-red-800 hover:bg-red-100"
                      : act.status === "Delayed"
                        ? "border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                        : "border border-slate-200 bg-slate-50 text-slate-800 hover:border-cyan-500 hover:bg-cyan-50"
                  }`}
                >
                  {act.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Map & Journey Timeline */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* E. Complete Shipment Journey Timeline */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
            <h2 className="font-display mb-4 flex items-center gap-2 text-base font-bold text-[#0A192F]">
              <Truck className="h-4 w-4 text-cyan-600" /> Complete Shipment Journey Timeline
            </h2>
            <div className="relative space-y-4 border-l-2 border-cyan-200 pl-5">
              {timeline.map((ev, idx) => (
                <div key={ev.id || idx} className="relative">
                  <span
                    className={`absolute -left-[27px] top-1 h-3.5 w-3.5 rounded-full border-2 border-white ${
                      idx === 0 ? "bg-cyan-600 ring-4 ring-cyan-100" : "bg-slate-400"
                    }`}
                  />
                  <div className={`rounded-xl border p-3 text-xs ${idx === 0 ? "border-cyan-200 bg-cyan-50/40" : "border-slate-100 bg-slate-50"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{ev.event_name}</span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {new Date(ev.event_timestamp).toLocaleString()}
                      </span>
                    </div>
                    <div className="mt-1 text-slate-700">
                      <strong>{ev.location_name}</strong>
                      {ev.facility_name ? ` — ${ev.facility_name}` : ""}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className={`rounded px-2 py-0.5 font-semibold ${getStatusBadgeStyle(ev.status_after)}`}>
                        {ev.status_after}
                      </span>
                      <span className={`rounded px-2 py-0.5 font-semibold ${getConditionBadgeStyle(ev.condition_after)}`}>
                        {ev.condition_after}
                      </span>
                      {isAuthed && ev.updated_by && (
                        <span className="text-slate-500">
                          Updated by <strong>{ev.updated_by}</strong>
                        </span>
                      )}
                    </div>
                    {ev.notes && <p className="mt-1.5 text-[11px] text-slate-600">{ev.notes}</p>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* F. Package Location Map & D. Condition / Damage History */}
          <div className="space-y-6 lg:col-span-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="font-display mb-3 flex items-center gap-2 text-base font-bold text-[#0A192F]">
                <Package className="h-4 w-4 text-cyan-600" /> Package Route &amp; Checkpoints Map
              </h2>
              <CargoTrackMap points={mapPoints} heightClass="h-72" />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="font-display mb-3 text-base font-bold text-[#0A192F]">
                Condition Monitoring &amp; Damage History
              </h2>

              {damageList.length === 0 ? (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> No damage reports recorded for this package.
                </div>
              ) : (
                <div className="space-y-3">
                  {damageList.map((dmg) => (
                    <div key={dmg.report_code} className="rounded-xl border border-orange-200 bg-orange-50/50 p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-bold text-orange-900">
                          {dmg.report_code} • {dmg.damage_category} ({dmg.severity})
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            dmg.resolution_status === "Resolved"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-orange-600 text-white"
                          }`}
                        >
                          {dmg.resolution_status}
                        </span>
                      </div>
                      <div className="mt-1 text-slate-700">
                        Location: <strong>{dmg.reported_location}</strong> •{" "}
                        {new Date(dmg.reported_at).toLocaleString()}
                      </div>
                      {isAuthed && (
                        <>
                          <p className="mt-1 text-slate-700">{dmg.description}</p>
                          <div className="mt-1 text-[11px] text-slate-500">
                            Reported by: <strong>{dmg.reported_by}</strong> ({dmg.reported_by_role})
                          </div>
                          {dmg.resolution_notes && (
                            <div className="mt-2 rounded bg-white p-2 text-[11px] text-emerald-800">
                              <strong>Resolution ({dmg.resolved_by}):</strong> {dmg.resolution_notes}
                            </div>
                          )}
                          {dmg.resolution_status !== "Resolved" && can("cargo:write") && (
                            <button
                              onClick={() => setResolveTarget(dmg)}
                              className="mt-2 rounded-lg bg-emerald-700 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                            >
                              Inspect &amp; Resolve
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Evidence Photos (Authenticated Only) */}
              {isAuthed && evidence.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <div className="mb-2 text-xs font-bold uppercase text-slate-500">
                    Uploaded Damage &amp; Inspection Photographs ({evidence.length})
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {evidence.map((ev) => (
                      <div key={ev.id} className="overflow-hidden rounded-xl border border-slate-200">
                        <img src={ev.data_url} alt={ev.file_name} className="h-32 w-full object-cover" />
                        <div className="bg-slate-50 px-2 py-1 text-[10px] text-slate-600">
                          {ev.caption} ({ev.uploaded_by})
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {isAuthed && exceptions.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-3 text-xs">
                  <div className="mb-1.5 font-bold uppercase text-slate-500">Cargo Exceptions</div>
                  {exceptions.map((ex) => (
                    <div key={ex.id} className="mb-1.5 rounded-lg bg-slate-50 px-3 py-2">
                      <span className="font-mono font-bold">{ex.exception_code}</span> — {ex.title} ({ex.status})
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Checkpoint Action Modal */}
      {actionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
          <form onSubmit={handleCheckpointSubmit} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-display text-lg font-bold text-[#0A192F]">{actionModal.eventName}</h3>
              <button type="button" onClick={() => setActionModal(null)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Checkpoint Location</label>
              <input required value={cpLocation} onChange={(e) => setCpLocation(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Facility / Vessel / Gate</label>
              <input value={cpFacility} onChange={(e) => setCpFacility(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Physical Condition Observed</label>
              <select value={cpCondition} onChange={(e) => setCpCondition(e.target.value as CargoCondition)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option>Good</option>
                <option>Under Inspection</option>
                <option>Damaged</option>
                <option>Severely Damaged</option>
                <option>Wet / Moisture Detected</option>
                <option>Temperature Excursion</option>
                <option>Packaging Compromised</option>
                <option>Missing Components</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Inspection / Handling Notes</label>
              <textarea rows={2} value={cpNotes} onChange={(e) => setCpNotes(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setActionModal(null)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <ActionButton type="submit" variant="primary" loading={submittingCp} loadingLabel="Saving..." className="rounded-lg px-4 py-2 text-xs">
                Save Checkpoint (Offline-Safe)
              </ActionButton>
            </div>
          </form>
        </div>
      )}

      {/* Damage Report Modal */}
      {damageModalOpen && (
        <DamageReportModal
          cargoCode={pkg.cargo_code}
          cargoTitle={pkg.title}
          defaultLocation={pkg.current_location}
          reportingUser={user?.fullName || user?.username || "Operator"}
          onSubmit={handleDamageSubmit}
          onClose={() => setDamageModalOpen(false)}
        />
      )}

      {/* Resolve Damage Modal */}
      {resolveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
          <form onSubmit={handleResolveDamage} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-[#0A192F]">
              Inspect &amp; Resolve {resolveTarget.report_code}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Post-Inspection Condition</label>
              <select value={resolveNextCondition} onChange={(e) => setResolveNextCondition(e.target.value as CargoCondition)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option>Good</option>
                <option>Under Inspection</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Post-Inspection Status</label>
              <select value={resolveNextStatus} onChange={(e) => setResolveNextStatus(e.target.value as CargoStatus)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option>Ready for Dispatch</option>
                <option>In Transit</option>
                <option>Customs / Inspection</option>
                <option>Returned</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Resolution &amp; Inspection Notes</label>
              <textarea required rows={3} value={resolveNotes} onChange={(e) => setResolveNotes(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setResolveTarget(null)} className="rounded-lg border px-4 py-2 text-xs">Cancel</button>
              <ActionButton type="submit" variant="success" loading={submittingResolve} loadingLabel="Saving..." className="rounded-lg px-4 py-2 text-xs font-bold">
                Confirm Resolution
              </ActionButton>
            </div>
          </form>
        </div>
      )}

      {/* Printable Label Modal */}
      {qrOpen && (
        <QrCodeModal
          code={pkg.cargo_code}
          trackingToken={pkg.tracking_token}
          title={pkg.title}
          subtitle={`${pkg.category} • ${pkg.destination_name || "Polar Station"}`}
          metadata={[
            { label: "Origin", value: pkg.origin_name || "NCPOR Goa" },
            { label: "Destination", value: pkg.destination_name || "Polar Station" },
            { label: "Priority", value: pkg.priority },
            { label: "Weight", value: `${pkg.weight_kg} kg` },
            { label: "Shipment Ref", value: pkg.shipment_code || "Unassigned" },
            { label: "Handling", value: `${pkg.is_fragile ? "FRAGILE • " : ""}${pkg.temperature_req}` },
          ]}
          onClose={() => setQrOpen(false)}
        />
      )}
    </div>
  );
}
