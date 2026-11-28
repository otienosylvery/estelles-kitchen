
-- ==========================================
-- ESTELLE'S KITCHEN
-- Initial database schema
-- ==========================================

-- 1. SERVICES TABLE
CREATE TABLE IF NOT EXISTS public.services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    display_order INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. BOOKINGS TABLE
CREATE TABLE IF NOT EXISTS public.bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    customer_name TEXT NOT NULL,
    customer_email TEXT,
    customer_phone TEXT NOT NULL,

    service_id UUID NOT NULL
        REFERENCES public.services(id) ON DELETE RESTRICT,

    requested_date DATE,
    guest_count TEXT,
    budget_range TEXT,
    additional_details TEXT,

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending',
            'confirmed',
            'completed',
            'cancelled'
        )),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. ENABLE ROW LEVEL SECURITY
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

-- 4. PUBLIC SERVICE ACCESS
CREATE POLICY "Anyone can view active services"
ON public.services
FOR SELECT
TO anon, authenticated
USING (is_active = TRUE);

-- 5. PUBLIC BOOKING SUBMISSIONS
CREATE POLICY "Anyone can submit a booking"
ON public.bookings
FOR INSERT
TO anon, authenticated
WITH CHECK (TRUE);

-- 6. GRANT MINIMUM REQUIRED API PERMISSIONS
GRANT SELECT ON public.services TO anon, authenticated;
GRANT INSERT ON public.bookings TO anon, authenticated;

-- 7. INSERT THE SIX WEBSITE SERVICES
INSERT INTO public.services (name, slug, display_order)
VALUES
    ('Private Dining', 'private-dining', 1),
    ('Event Catering', 'event-catering', 2),
    ('In-home Meal Preparation', 'in-home-meal-preparation', 3),
    ('Weekly Meal Plans', 'weekly-meal-plans', 4),
    ('Cooking Classes', 'cooking-classes', 5),
    ('Corporate Dining', 'corporate-dining', 6)
ON CONFLICT (slug) DO NOTHING;
