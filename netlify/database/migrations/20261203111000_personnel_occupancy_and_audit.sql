-- AURORA-LINK Personnel Check-In / Check-Out & Station Occupancy Migration

ALTER TABLE stations
  ADD COLUMN IF NOT EXISTS current_occupancy INTEGER NOT NULL DEFAULT 0;

ALTER TABLE expedition_members
  ADD COLUMN IF NOT EXISTS last_updated_by TEXT;

-- Backfill accurate station occupancy from currently Checked In / In Field members
UPDATE stations s
SET current_occupancy = COALESCE(sub.cnt, 0)
FROM (
  SELECT assigned_station_id, COUNT(*)::int AS cnt
  FROM expedition_members
  WHERE assigned_station_id IS NOT NULL AND status IN ('Checked In', 'In Field')
  GROUP BY assigned_station_id
) sub
WHERE s.id = sub.assigned_station_id;
