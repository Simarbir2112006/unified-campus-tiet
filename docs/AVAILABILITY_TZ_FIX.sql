-- Availability windows are now read as Asia/Kolkata wall-clock time.
-- Rows entered with the old workaround (hours typed 5.5 h EARLIER than intended, e.g. 12:30 for 18:00)
-- must move forward 5 h 30 min. Rows that were typed correctly must NOT be touched.
-- Review, fill in the ids, and change ROLLBACK to COMMIT. Nothing here runs automatically.
BEGIN;

-- 1. Look at every window and decide which ones used the workaround.
SELECT id, professor_id, weekday, start_time, end_time FROM availability_windows ORDER BY professor_id, weekday, start_time;

-- 2. Backup, then preview the shifted values for the ids you chose. Rows where either end would pass midnight
--    (start or end at or after 18:30) cannot be shifted in place: fix those by hand in the availability editor.
CREATE TABLE availability_windows_backup_tz AS SELECT * FROM availability_windows;

SELECT id, start_time, end_time,
       start_time + interval '5 hours 30 minutes' AS new_start,
       end_time   + interval '5 hours 30 minutes' AS new_end
FROM availability_windows
WHERE id IN (/* ids that used the workaround */ -1);

-- 3. Apply only to rows that stay within the same day.
UPDATE availability_windows
SET start_time = start_time + interval '5 hours 30 minutes',
    end_time   = end_time   + interval '5 hours 30 minutes'
WHERE id IN (/* same ids */ -1)
  AND start_time < time '18:30' AND end_time < time '18:30';

ROLLBACK;  -- change to COMMIT when the preview is right; drop availability_windows_backup_tz later
-- Blackout dates are plain calendar dates and need no change.
