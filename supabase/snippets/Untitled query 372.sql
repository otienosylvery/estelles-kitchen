SELECT
    tablename,
    rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename = 'enquiry_contact_rate_limits';

SELECT
    policyname,
    cmd
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'bookings';