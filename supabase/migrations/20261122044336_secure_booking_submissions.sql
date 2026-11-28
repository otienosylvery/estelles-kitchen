
-- --------------------------------------------------
-- SECURE BOOKING SUBMISSIONS
-- --------------------------------------------------

-- Remove direct public booking submissions.
DROP POLICY IF EXISTS "Anyone can submit a booking"
ON public.bookings;

REVOKE INSERT ON TABLE public.bookings
FROM anon, authenticated;

REVOKE INSERT (
    customer_name,
    customer_email,
    customer_phone,
    service_id,
    requested_date,
    guest_count,
    budget_range,
    additional_details
) ON TABLE public.bookings
FROM anon, authenticated;


-- --------------------------------------------------
-- PRIVATE CONTACT RATE-LIMIT STORAGE
-- --------------------------------------------------

CREATE TABLE public.enquiry_contact_rate_limits (
    identifier_hash text PRIMARY KEY,
    window_started_at timestamptz NOT NULL,
    request_count integer NOT NULL DEFAULT 0,
    CONSTRAINT valid_identifier_hash
        CHECK (identifier_hash ~ '^[a-f0-9]{64}$'),
    CONSTRAINT valid_request_count
        CHECK (request_count >= 0)
);

ALTER TABLE public.enquiry_contact_rate_limits
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.enquiry_contact_rate_limits
FROM PUBLIC, anon, authenticated;


-- --------------------------------------------------
-- ATOMIC RATE-LIMIT FUNCTION
-- --------------------------------------------------

CREATE OR REPLACE FUNCTION public.consume_enquiry_contact_rate_limit(
    p_identifier_hash text,
    p_max_requests integer,
    p_window_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_request_count integer;
BEGIN
    IF p_identifier_hash IS NULL
       OR p_identifier_hash !~ '^[a-f0-9]{64}$'
       OR p_max_requests < 1
       OR p_window_seconds < 1
    THEN
        RAISE EXCEPTION 'Invalid rate-limit parameters';
    END IF;

    INSERT INTO public.enquiry_contact_rate_limits AS limits (
        identifier_hash,
        window_started_at,
        request_count
    )
    VALUES (
        p_identifier_hash,
        pg_catalog.now(),
        1
    )
    ON CONFLICT (identifier_hash)
    DO UPDATE SET
        window_started_at =
            CASE
                WHEN limits.window_started_at <=
                    pg_catalog.now() -
                    pg_catalog.make_interval(
                        secs => p_window_seconds
                    )
                THEN pg_catalog.now()
                ELSE limits.window_started_at
            END,
        request_count =
            CASE
                WHEN limits.window_started_at <=
                    pg_catalog.now() -
                    pg_catalog.make_interval(
                        secs => p_window_seconds
                    )
                THEN 1
                ELSE limits.request_count + 1
            END
    RETURNING request_count
    INTO v_request_count;

    RETURN v_request_count <= p_max_requests;
END;
$function$;


-- Only the Edge Function's service role may execute it.
REVOKE ALL ON FUNCTION
public.consume_enquiry_contact_rate_limit(text, integer, integer)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.consume_enquiry_contact_rate_limit(text, integer, integer)
TO service_role;
