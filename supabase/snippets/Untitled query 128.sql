
-- Remove broad table-level insert permissions
REVOKE INSERT ON public.bookings
FROM anon, authenticated;

-- Allow insertion only into customer-submitted fields
GRANT INSERT (
    customer_name,
    customer_email,
    customer_phone,
    service_id,
    requested_date,
    guest_count,
    budget_range,
    additional_details
)
ON public.bookings
TO anon, authenticated;
