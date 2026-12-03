import React, { useEffect, useRef } from "react";
import L from "leaflet";
import type { EmergencyIncident, PersonnelMovement, Shipment, Station } from "../types/aurora";

interface PolarMapProps {
  stations: Station[];
  shipments?: Shipment[];
  movements?: PersonnelMovement[];
  incidents?: EmergencyIncident[];
  heightClass?: string;
}

export function PolarMap({
  stations,
  shipments = [],
  movements = [],
  incidents = [],
  heightClass = "h-80",
}: PolarMapProps) {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!mapElRef.current) return;
    if (mapRef.current) {
      mapRef.current.stop();
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(mapElRef.current, {
      center: [-30, 35],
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

    // Stations
    stations.forEach((st) => {
      const color =
        st.region === "Antarctic"
          ? "#06B6D4"
          : st.region === "Arctic"
            ? "#38BDF8"
            : "#0A192F";
      L.circleMarker([st.latitude, st.longitude], {
        radius: 8,
        color: "#FFFFFF",
        weight: 2,
        fillColor: color,
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<div style="font-size:12px">
            <strong>${st.name}</strong><br/>
            <span>${st.region} • ${st.temperature_c}°C</span><br/>
            <span>${st.comms_status}</span>
          </div>`
        )
        .addTo(map);
    });

    // Shipment routes
    shipments.forEach((sh) => {
      const pts = (sh.route_waypoints_json || [])
        .filter((w) => Number.isFinite(w.lat) && Number.isFinite(w.lng))
        .map((w) => [w.lat, w.lng] as [number, number]);
      if (pts.length >= 2) {
        L.polyline(pts, {
          color: sh.status === "Delayed" ? "#F59E0B" : "#0EA5E9",
          weight: 2.5,
          dashArray: sh.status === "Delivered" ? undefined : "6 6",
        })
          .bindPopup(
            `<div style="font-size:12px"><strong>${sh.shipment_code}</strong><br/>${sh.vessel_or_vehicle}<br/>Status: ${sh.status}</div>`
          )
          .addTo(map);
      }
    });

    // Field Movements (manual / simulated locations)
    movements.forEach((mv) => {
      if (mv.latitude !== null && mv.longitude !== null) {
        L.circleMarker([mv.latitude, mv.longitude], {
          radius: 6,
          color: "#FFFFFF",
          weight: 1.5,
          fillColor: mv.status === "Overdue" ? "#EF4444" : "#10B981",
          fillOpacity: 0.9,
        })
          .bindPopup(
            `<div style="font-size:12px">
              <strong>${mv.personnel_name}</strong> (${mv.status})<br/>
              ${mv.last_reported_location}<br/>
              <em>Source: ${mv.location_source}</em>
            </div>`
          )
          .addTo(map);
      }
    });

    // Open Incidents
    incidents
      .filter((inc) => inc.status !== "Resolved" && inc.latitude !== null && inc.longitude !== null)
      .forEach((inc) => {
        L.circleMarker([inc.latitude!, inc.longitude!], {
          radius: 9,
          color: "#FEF2F2",
          weight: 2,
          fillColor: "#DC2626",
          fillOpacity: 0.95,
        })
          .bindPopup(
            `<div style="font-size:12px">
              <strong style="color:#DC2626">${inc.incident_code} (${inc.severity})</strong><br/>
              ${inc.title}<br/>${inc.location_detail}
            </div>`
          )
          .addTo(map);
      });

    return () => {
      map.stop();
      map.remove();
      mapRef.current = null;
    };
  }, [stations, shipments, movements, incidents]);

  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
      <div ref={mapElRef} className={`w-full ${heightClass}`} />
      <div className="flex flex-wrap items-center gap-4 border-t border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-600">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-cyan-500" /> Antarctic Stations
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-400" /> Arctic Station
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#0A192F]" /> Logistics Hubs
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-600" /> Active Incidents / Overdue
        </span>
        <span className="ml-auto text-slate-400">
          Map tiles cached when viewed online; coordinates use manual/simulated station relays offline.
        </span>
      </div>
    </div>
  );
}
