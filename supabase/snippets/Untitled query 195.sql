
-- ==========================================
-- ESTELLE'S KITCHEN
-- Gallery and Testimonials
-- ==========================================

-- 1. GALLERY TABLE
CREATE TABLE IF NOT EXISTS public.gallery (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    title TEXT NOT NULL,
    description TEXT,
    image_url TEXT NOT NULL,
    alt_text TEXT NOT NULL,

    category TEXT NOT NULL DEFAULT 'food'
        CHECK (category IN ('food', 'events', 'other')),

    display_order INTEGER NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. TESTIMONIALS TABLE
CREATE TABLE IF NOT EXISTS public.testimonials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    customer_name TEXT NOT NULL,
    testimonial TEXT NOT NULL,

    display_order INTEGER NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. ENABLE ROW LEVEL SECURITY
ALTER TABLE public.gallery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;

-- 4. PUBLIC ACCESS TO PUBLISHED GALLERY ITEMS
CREATE POLICY "Anyone can view published gallery items"
ON public.gallery
FOR SELECT
TO anon, authenticated
USING (is_published = TRUE);

GRANT SELECT ON public.gallery TO anon, authenticated;

-- 5. PUBLIC ACCESS TO PUBLISHED TESTIMONIALS
CREATE POLICY "Anyone can view published testimonials"
ON public.testimonials
FOR SELECT
TO anon, authenticated
USING (is_published = TRUE);

GRANT SELECT ON public.testimonials TO anon, authenticated;

-- 6. INDEXES FOR COMMON QUERIES
CREATE INDEX IF NOT EXISTS idx_bookings_status
ON public.bookings(status);

CREATE INDEX IF NOT EXISTS idx_bookings_created_at
ON public.bookings(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bookings_service_id
ON public.bookings(service_id);

CREATE INDEX IF NOT EXISTS idx_gallery_display
ON public.gallery(is_published, display_order);

CREATE INDEX IF NOT EXISTS idx_testimonials_display
ON public.testimonials(is_published, display_order);

-- 7. AUTOMATIC UPDATED_AT TIMESTAMPS
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- Apply timestamp triggers to all four tables
CREATE OR REPLACE TRIGGER services_updated_at
BEFORE UPDATE ON public.services
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE TRIGGER bookings_updated_at
BEFORE UPDATE ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE TRIGGER gallery_updated_at
BEFORE UPDATE ON public.gallery
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE TRIGGER testimonials_updated_at
BEFORE UPDATE ON public.testimonials
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
