-- An interview only counts as completed ("realizada") when one of its
-- interviewers confirms it. NULL means it has not been confirmed.
ALTER TABLE psel_interview_bookings
  ADD COLUMN completed_at TIMESTAMPTZ,
  ADD COLUMN completed_by UUID REFERENCES users(id) ON DELETE SET NULL;

-- Interviews evaluated before this feature did take place.
UPDATE psel_interview_bookings b
SET completed_at = COALESCE(e.created_at, NOW()),
    completed_by = e.evaluator_id
FROM psel_interview_evaluations e
WHERE e.booking_id = b.id;
