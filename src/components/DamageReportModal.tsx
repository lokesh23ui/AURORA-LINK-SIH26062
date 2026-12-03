import React, { useState } from "react";
import { AlertTriangle, Camera, Trash2, X } from "lucide-react";
import { ActionButton } from "./ActionButton";

export interface EvidenceDraft {
  file_name: string;
  mime_type: string;
  data_url: string;
  caption: string;
}

interface DamageReportModalProps {
  cargoCode: string;
  cargoTitle: string;
  defaultLocation: string;
  reportingUser: string;
  onSubmit: (payload: {
    damage_category: string;
    severity: "Critical" | "High" | "Medium" | "Low";
    description: string;
    reported_location: string;
    reported_at: string;
    inspection_notes: string;
    evidence: EvidenceDraft[];
  }) => Promise<void>;
  onClose: () => void;
}

const DAMAGE_CATEGORIES = [
  "Packaging Compromised",
  "Damaged",
  "Severely Damaged",
  "Wet / Moisture Detected",
  "Temperature Excursion",
  "Missing Components",
];

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 960;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function DamageReportModal({
  cargoCode,
  cargoTitle,
  defaultLocation,
  reportingUser,
  onSubmit,
  onClose,
}: DamageReportModalProps) {
  const [category, setCategory] = useState(DAMAGE_CATEGORIES[0]);
  const [severity, setSeverity] = useState<"Critical" | "High" | "Medium" | "Low">("High");
  const [location, setLocation] = useState(defaultLocation || "Checkpoint Bay");
  const [reportedAt, setReportedAt] = useState(new Date().toISOString().slice(0, 16));
  const [description, setDescription] = useState("");
  const [inspectionNotes, setInspectionNotes] = useState("Action Required: Inspection before dispatch.");
  const [evidence, setEvidence] = useState<EvidenceDraft[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 3);
    const items: EvidenceDraft[] = [];
    for (const f of files) {
      try {
        const dataUrl = await compressImageToDataUrl(f);
        items.push({
          file_name: f.name,
          mime_type: "image/jpeg",
          data_url: dataUrl,
          caption: `Evidence: ${f.name}`,
        });
      } catch {
        // skip unreadable file
      }
    }
    setEvidence((prev) => [...prev, ...items].slice(0, 4));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit({
        damage_category: category,
        severity,
        description,
        reported_location: location,
        reported_at: new Date(reportedAt).toISOString(),
        inspection_notes: inspectionNotes,
        evidence,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="max-h-[92vh] w-full max-w-lg space-y-3.5 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-orange-700">
              <AlertTriangle className="h-4 w-4" /> Report Cargo Damage / Exception
            </div>
            <h3 className="mt-0.5 font-display text-lg font-bold text-slate-900">
              {cargoCode} — {cargoTitle}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Damage Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              {DAMAGE_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Damage Severity</label>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as any)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option>Critical</option>
              <option>High</option>
              <option>Medium</option>
              <option>Low</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Current Location</label>
            <input
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Date &amp; Time</label>
            <input
              type="datetime-local"
              required
              value={reportedAt}
              onChange={(e) => setReportedAt(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Reporting Operator
          </label>
          <input
            disabled
            value={reportingUser}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-500"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Damage Description</label>
          <textarea
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe structural damage, moisture exposure, broken seals, or missing components..."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">Inspection Notes</label>
          <input
            value={inspectionNotes}
            onChange={(e) => setInspectionNotes(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Evidence Photographs (Up to 4 images)
          </label>
          <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-600 hover:border-cyan-500 hover:bg-cyan-50/40">
            <Camera className="h-4 w-4 text-cyan-600" />
            <span>Upload / Capture Photo Evidence</span>
            <input type="file" accept="image/*" multiple onChange={handleFiles} className="hidden" />
          </label>
          {evidence.length > 0 && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              {evidence.map((ev, idx) => (
                <div key={idx} className="relative overflow-hidden rounded-lg border border-slate-200">
                  <img src={ev.data_url} alt={ev.file_name} className="h-24 w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setEvidence((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute top-1 right-1 rounded bg-slate-900/75 p-1 text-white"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
          >
            Cancel
          </button>
          <ActionButton
            type="submit"
            variant="warning"
            loading={submitting}
            loadingLabel="Submitting Report..."
            className="rounded-lg px-4 py-2 text-xs font-bold"
          >
            Submit Damage Report &amp; Alert
          </ActionButton>
        </div>
      </form>
    </div>
  );
}
