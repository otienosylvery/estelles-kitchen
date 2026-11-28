SELECT
  customer_name,
  customer_phone,
  customer_email,
  preferred_date,
  requirements,
  source,
  status,
  created_at
FROM public.enquiries
ORDER BY created_at DESC
LIMIT 1;