-- Registration deadline ("data final de inscrições"). After it, the public
-- application page closes and new applications are rejected, while the process
-- itself stays active until ends_at (interviews, stages...).
-- Optional: when NULL, applications stay open until ends_at.
ALTER TABLE selection_processes ADD COLUMN applications_end_at TIMESTAMPTZ;

ALTER TABLE selection_processes
  ADD CONSTRAINT applications_end_within_process CHECK (
    applications_end_at IS NULL
    OR (applications_end_at > starts_at AND applications_end_at <= ends_at)
  );
