import React, { useEffect, useRef } from "react";
import L from "leaflet";

interface MapPoint {
  label: string;
  sublabel?: string;
  lat: number;
  lng: number;
  kind: "origin" | "completed" | "current" | "pending" | "destination" | "damaged";
}

interface CargoTrackMapProps {
  points: MapPoint[];
  heightClass?: string;
}

const POINT_COLORS: Record<MapPoint["kind"], string> = {
  origin: "#0A192F",
  completed: "#0EA5E9",
  current: "#06B6D4",
  pending: "#94A3B8",
  destination: "#10B981",
  damaged: "#EA580C",
};

export function CargoTrackMap({ points, heightClass = "h-72" }: CargoTrackMapProps) {
  const elRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  const pointsKey = JSON.stringify(points);

  useEffect(() => {
    if (!elRef.current) return;
    if (mapRef.current) {
      mapRef.current.stop();
      mapRef.current.remove();
      mapRef.current = null;
    }

    const validPoints = points.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
    const center: [number, number] =
      validPoints.length > 0 ? [validPoints[0].lat, validPoints[0].lng] : [-30, 35];

    const map = L.map(elRef.current, {
      center,
      zoom: 2,
      minZoom: 1,
      worldCopyJump: true,
      zoomAnimation: false,
      fadeAnimation: false,
      markerZoomAnimation: false,
    });
    mapRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 16,
    }).addTo(map);

    if (validPoints.length >= 2) {
      const latlngs = validPoints.map((p) => [p.lat, p.lng] as [number, number]);
      L.polyline(latlngs, {
        color: "#0284C7",
        weight: 3,
        dashArray: "6 6",
      }).addTo(map);
      map.fitBounds(L.latLngBounds(latlngs), { padding: [32, 32], maxZoom: 5, animate: false });
    }

    validPoints.forEach((pt) => {
      L.circleMarker([pt.lat, pt.lng], {
        radius: pt.kind === "current" || pt.kind === "damaged" ? 10 : 7,
        color: "#FFFFFF",
        weight: 2,
        fillColor: POINT_COLORS[pt.kind],
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<div style="font-size:12px">
            <strong>${pt.label}</strong><br/>
            <span>${pt.sublabel || pt.kind.toUpperCase()}</span>
          </div>`
        )
        .addTo(map);
    });

    return () => {
      map.stop();
      map.remove();
      mapRef.current = null;
    };
  }, [pointsKey]);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
      <div ref={elRef} className={`w-full ${heightClass}`} />
      <div className="flex flex-wrap items-center gap-4 border-t border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-600">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#0A192F]" /> Origin
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-500" /> Completed Checkpoint
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-cyan-500" /> Current Location
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" /> Destination
        </span>
        <span className="ml-auto text-slate-400">
          Checkpoint &amp; simulated relay coordinates (non-GPS).
        </span>
      </div>
    </div>
  );
}
