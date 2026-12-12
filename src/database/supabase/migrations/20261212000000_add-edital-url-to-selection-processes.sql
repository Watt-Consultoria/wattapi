-- Link to the selection process notice ("edital"), shown on the public
-- application page. Optional: older processes have none.
ALTER TABLE selection_processes ADD COLUMN edital_url TEXT;
