# AURORA-LINK | SIH26062
**Integrated Polar Expedition Logistics and Asset Management System**

Built for **Ministry of Earth Sciences (MoES)** & **National Centre for Polar and Ocean Research (NCPOR)**  
**Category:** Software | **Theme:** Smart Automation  
**Team:** Mission Tech — Lokesh A (`192512293`), Suseendhar S (`192512237`) | Saveetha School of Engineering

---

## Key Capabilities

1. **Expedition Command Centre** — Active expeditions, station telemetry (`Maitri`, `Bharati`, `Himadri`), interactive Leaflet map, Recharts pipeline analytics, and expedition milestone calendar.
2. **Expedition Planning** — Create/edit expeditions, assign managers & personnel, manage milestones, and export manifests.
3. **Smart Cargo Tracking & QR** — Unique cargo IDs (`CRG-AUR-XXXX`), QR code label generation/printing, camera & manual QR scanning, 9-stage status lifecycle, and flagged Missing/Damaged alerts.
4. **Asset & Maintenance Management** — Equipment registry, QR labels, station custody, condition tracking, preventive & corrective repair scheduling.
5. **Station Inventory & Resupply** — Station-wise stock ledger, consumption/restock logging, minimum/reorder & expiry alerts, and resupply request approval workflow.
6. **Personnel & Field Movements** — Roster check-in/out with strict RBAC masking of sensitive PII, departure tracking, overdue alerts, and manual/simulated relay location check-ins.
7. **Polar Emergency Response Centre** — One-tap SOS trigger, severity-graded incidents (`Critical`, `High`, `Medium`, `Low`), acknowledgement, responder dispatch, and resolution tracking.
8. **Logistics & Transportation** — Icebreaker/aircraft/snowcat allocation, route waypoints, delay alerts, and delivery confirmation.
9. **Reports & Analytics** — Multi-module analytics with CSV and PDF export.
10. **Offline-First PWA & Sync Engine** — Installable Workbox PWA with IndexedDB snapshot cache, offline mutation queue, automatic reconnect synchronization, and optimistic concurrency conflict resolution.

## Tech Stack
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Leaflet, `qrcode`, `html5-qrcode`, `jspdf`, `idb`, `vite-plugin-pwa`
- **Backend:** Netlify Functions v2 (`netlify/functions/api.mts`), `jose` JWT, `bcryptjs`
- **Database:** Netlify Database (Managed PostgreSQL) via `@netlify/database`

## Local Development

```bash
npm install
npx netlify database migrations apply
npx netlify dev
```

For demo credentials, see [DEMO_LOGIN_CREDENTIALS.md](./DEMO_LOGIN_CREDENTIALS.md).
