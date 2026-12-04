-- Option B only. Review, then change ROLLBACK to COMMIT at the bottom.
-- Removes: demo accounts, DEMO- Lost & Found reports, and ALL bookings (treated as throwaway).
BEGIN;

SELECT 'demo users' AS what, count(*) FROM users WHERE email IN ('browsertest.student@thapar.edu', 'browsertest.faculty@thapar.edu')
UNION ALL SELECT 'demo reports', count(*) FROM lost_found_report WHERE roll_number LIKE 'DEMO-%'
UNION ALL SELECT 'appointments', count(*) FROM appointments;

DELETE FROM notifications;
DELETE FROM appointment_events;
DELETE FROM appointment_proposals;
DELETE FROM appointments;
DELETE FROM lost_found_report WHERE roll_number LIKE 'DEMO-%';
DELETE FROM availability_windows WHERE professor_id IN (
  SELECT id FROM professor WHERE linked_user_id IN (SELECT id FROM users WHERE email IN ('browsertest.student@thapar.edu', 'browsertest.faculty@thapar.edu')));
UPDATE professor SET linked_user_id = NULL
  WHERE linked_user_id IN (SELECT id FROM users WHERE email IN ('browsertest.student@thapar.edu', 'browsertest.faculty@thapar.edu'));
-- password_set_tokens cascade and account_events keep a NULL actor when the user goes.
DELETE FROM users WHERE email IN ('browsertest.student@thapar.edu', 'browsertest.faculty@thapar.edu');

ROLLBACK;  -- change to COMMIT once the counts above look right
