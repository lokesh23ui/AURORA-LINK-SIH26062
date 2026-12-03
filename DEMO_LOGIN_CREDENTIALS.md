# AURORA-LINK (SIH26062) — Demo Login Credentials

> **IMPORTANT NOTICE:** All accounts below are **synthetic demonstration accounts** created strictly for evaluating AURORA-LINK in a sandbox environment. They do **not** represent real NCPOR, MoES, or government accounts or identities.

## Demo Accounts by Role

| Role | Username | Email | Password | Primary Station / Scope |
|---|---|---|---|---|
| **Super Administrator** | `cmd.arjun` | `superadmin@aurora-link.demo` | `AuroraCmd#2026!SA` | NCPOR Logistics HQ Goa (Full Access + Users + Audit) |
| **Expedition Manager** | `exp.meera` | `expedition@aurora-link.demo` | `PolarExp#2026!EM` | NCPOR Logistics HQ Goa (Expeditions, Milestones, Roster) |
| **Logistics Manager** | `log.vikram` | `logistics@aurora-link.demo` | `CargoLog#2026!LM` | Cape Town Polar Staging Port (Cargo, QR, Shipments, Resupply Approvals) |
| **Station Manager** | `stn.ananya` | `station@aurora-link.demo` | `MaitriStn#2026!SM` | Maitri Research Station (Inventory, Consumption, Station Check-In/Out) |
| **Asset Manager** | `ast.rohan` | `assets@aurora-link.demo` | `PolarAst#2026!AM` | Bharati Research Station (Assets, QR Registry, Maintenance) |
| **Safety Officer** | `saf.kavya` | `safety@aurora-link.demo` | `RescueSaf#2026!SO` | Maitri Research Station (Emergency SOS, Incidents, Field Movements) |
| **Viewer** | `obs.nikhil` | `viewer@aurora-link.demo` | `AuroraView#2026!VW` | NCPOR Logistics HQ Goa (Read-Only; Sensitive PII Masked) |

## Role-Based Access Verification Notes

- **Sensitive Personnel Data Protection:** Emergency contacts and medical clearance fields are masked as `[Restricted]` for `Logistics Manager`, `Asset Manager`, and `Viewer`. Only `Super Administrator`, `Expedition Manager`, `Station Manager`, and `Safety Officer` have `personnel:sensitive` permission.
- **Administration & Audit:** Only `Super Administrator` can create/toggle users or view security audit logs.
- **Offline Queue Support:** Field roles (`Super Administrator`, `Expedition Manager`, `Logistics Manager`, `Station Manager`, `Asset Manager`, `Safety Officer`) can queue offline mutations in IndexedDB and synchronize them upon reconnection. `Viewer` is strictly read-only.
