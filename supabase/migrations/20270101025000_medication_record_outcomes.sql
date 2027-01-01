-- The Medications page records three outcomes, but only 'taken' was allowed, so
-- "Not taken" and "PRN taken" could never be saved. 'skipped' stays allowed.
alter table public.medication_records
  drop constraint medication_records_status_check,
  add constraint medication_records_status_check
    check (status in ('taken', 'not_taken', 'prn_taken', 'skipped', 'corrected'));
