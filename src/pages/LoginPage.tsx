import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Compass, KeyRound, Lock, ShieldCheck, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const DEMO_ACCOUNTS = [
  { role: "Super Administrator", username: "cmd.arjun", station: "NCPOR Goa HQ" },
  { role: "Expedition Manager", username: "exp.meera", station: "NCPOR Goa HQ" },
  { role: "Logistics Manager", username: "log.vikram", station: "Cape Town Staging" },
  { role: "Station Manager", username: "stn.ananya", station: "Maitri Station" },
  { role: "Asset Manager", username: "ast.rohan", station: "Bharati Station" },
  { role: "Safety Officer", username: "saf.kavya", station: "Maitri Station" },
  { role: "Viewer (Read-Only)", username: "obs.nikhil", station: "NCPOR Goa HQ" },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(identifier, password);
      const redirect = searchParams.get("redirect");
      navigate(redirect && redirect.startsWith("/") ? redirect : "/");
    } catch (err: any) {
      setError(err?.message || "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="aurora-gradient flex min-h-screen flex-col justify-center px-4 py-10 text-slate-100">
      <div className="mx-auto grid w-full max-w-5xl gap-8 lg:grid-cols-12">
        {/* Left Brand & Mission Overview */}
        <div className="flex flex-col justify-between rounded-3xl border border-cyan-500/20 bg-slate-950/40 p-8 backdrop-blur-md lg:col-span-6">
          <div>
            <div className="flex items-center gap-3">
              <img src="/aurora-icon.svg" alt="AURORA-LINK" className="h-12 w-12 rounded-xl" />
              <div>
                <span className="inline-block rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-cyan-300">
                  SIH26062 • SMART AUTOMATION
                </span>
                <h1 className="font-display mt-1 text-2xl font-bold text-white">AURORA-LINK</h1>
              </div>
            </div>

            <p className="mt-5 text-lg font-medium text-cyan-100">
              Integrated Polar Expedition Logistics & Asset Management System
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Centralized offline-first command platform designed for Indian Antarctic (Maitri &amp; Bharati) and Arctic (Himadri) scientific expeditions under MoES / NCPOR.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                <div className="font-semibold text-cyan-300">Offline-First PWA</div>
                <p className="mt-1 text-slate-400">
                  IndexedDB local ledger with automatic reconnection sync &amp; conflict detection.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                <div className="font-semibold text-cyan-300">7-Role RBAC</div>
                <p className="mt-1 text-slate-400">
                  Scoped permissions, PII masking, JWT sessions, and immutable audit logs.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                <div className="font-semibold text-cyan-300">Smart QR Cargo</div>
                <p className="mt-1 text-slate-400">
                  Generate and scan cargo &amp; asset QR labels directly from field devices.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                <div className="font-semibold text-cyan-300">Polar Emergency SOS</div>
                <p className="mt-1 text-slate-400">
                  Severity-triaged incident command and overdue field team monitoring.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 border-t border-slate-800 pt-4 text-[11px] text-slate-400">
            Team <strong>Mission Tech</strong> (Lokesh A &amp; Suseendhar S) • Saveetha School of Engineering • Synthetic Demo Environment
          </div>
        </div>

        {/* Right Login Form & Demo Sandbox Reference */}
        <div className="flex flex-col justify-center rounded-3xl border border-slate-200 bg-white p-8 text-slate-900 shadow-2xl lg:col-span-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-700">
            <ShieldCheck className="h-4 w-4" /> Secure Command Authentication
          </div>
          <h2 className="font-display mt-1 text-2xl font-bold text-[#0A192F]">
            Sign in to Mission Control
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Use your assigned operational username or email address.
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Username or Email
              </label>
              <div className="relative mt-1">
                <User className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. cmd.arjun or superadmin@aurora-link.demo"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pr-4 pl-10 text-sm focus:border-cyan-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Password</label>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter account password"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pr-4 pl-10 text-sm focus:border-cyan-600 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A192F] py-3 text-sm font-semibold text-white transition hover:bg-[#132B4D] disabled:opacity-60"
            >
              <Compass className="h-4 w-4 text-cyan-400" />
              {submitting ? "Authenticating..." : "Launch Command Session"}
            </button>
          </form>

          {/* Synthetic Demo Directory */}
          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <KeyRound className="h-3.5 w-3.5 text-cyan-600" />
              Simulated Demo Sandbox Accounts (Click to select username)
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Passwords for each role are stored in <code className="font-mono">DEMO_LOGIN_CREDENTIALS.md</code>. Synthetic accounts only.
            </p>
            <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.username}
                  type="button"
                  onClick={() => setIdentifier(acc.username)}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11px] transition hover:border-cyan-500 hover:bg-cyan-50/40"
                >
                  <div>
                    <div className="font-semibold text-slate-800">{acc.role}</div>
                    <div className="font-mono text-[10px] text-cyan-700">{acc.username}</div>
                  </div>
                  <span className="text-[10px] text-slate-400">{acc.station}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
