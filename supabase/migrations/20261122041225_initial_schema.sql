SET local check_function_bodies = off;


CREATE TABLE "public"."bookings" (
  "id"                 uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "customer_name"      text                     NOT NULL,
  "customer_email"     text,
  "customer_phone"     text                     NOT NULL,
  "service_id"         uuid                     NOT NULL,
  "requested_date"     date,
  "guest_count"        text,
  "budget_range"       text,
  "additional_details" text,
  "status"             text                     NOT NULL DEFAULT 'pending'::text,
  "created_at"         timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"         timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "bookings_pkey" PRIMARY KEY (id),
  CONSTRAINT "bookings_status_check" CHECK ((status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'completed'::text, 'cancelled'::text])))
);

ALTER TABLE "public"."bookings"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."gallery" (
  "id"            uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "title"         text                     NOT NULL,
  "description"   text,
  "image_url"     text                     NOT NULL,
  "alt_text"      text                     NOT NULL,
  "category"      text                     NOT NULL DEFAULT 'food'::text,
  "display_order" integer                  NOT NULL DEFAULT 0,
  "is_published"  boolean                  NOT NULL DEFAULT false,
  "created_at"    timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"    timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "gallery_category_check" CHECK ((category = ANY (ARRAY['food'::text, 'events'::text, 'other'::text]))),
  CONSTRAINT "gallery_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."gallery"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."services" (
  "id"            uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "name"          text                     NOT NULL,
  "slug"          text                     NOT NULL,
  "description"   text,
  "display_order" integer                  NOT NULL DEFAULT 0,
  "is_active"     boolean                  NOT NULL DEFAULT true,
  "created_at"    timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"    timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "services_pkey" PRIMARY KEY (id),
  CONSTRAINT "services_slug_key" UNIQUE (slug)
);

ALTER TABLE "public"."services"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."testimonials" (
  "id"            uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "customer_name" text                     NOT NULL,
  "testimonial"   text                     NOT NULL,
  "display_order" integer                  NOT NULL DEFAULT 0,
  "is_published"  boolean                  NOT NULL DEFAULT false,
  "created_at"    timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at"    timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "testimonials_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."testimonials"
  ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.set_updated_at()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  AS $function$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$function$;

ALTER TABLE "public"."bookings"
  ADD CONSTRAINT "bookings_service_id_fkey" FOREIGN KEY (service_id) REFERENCES public.services(id) ON DELETE RESTRICT;

CREATE INDEX idx_bookings_created_at ON public.bookings USING btree (created_at DESC);

CREATE INDEX idx_bookings_service_id ON public.bookings USING btree (service_id);

CREATE INDEX idx_bookings_status ON public.bookings USING btree (status);

CREATE INDEX idx_gallery_display ON public.gallery USING btree (is_published, display_order);

CREATE INDEX idx_testimonials_display ON public.testimonials USING btree (is_published, display_order);

CREATE TRIGGER bookings_updated_at
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER gallery_updated_at
  BEFORE UPDATE ON public.gallery
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER services_updated_at
  BEFORE UPDATE ON public.services
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER testimonials_updated_at
  BEFORE UPDATE ON public.testimonials
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Anyone can submit a booking" ON "public"."bookings"
  FOR INSERT
  TO "anon", "authenticated"
  WITH CHECK (true);

CREATE POLICY "Anyone can view published gallery items" ON "public"."gallery"
  FOR SELECT
  TO "anon", "authenticated"
  USING ((is_published = true));

CREATE POLICY "Anyone can view active services" ON "public"."services"
  FOR SELECT
  TO "anon", "authenticated"
  USING ((is_active = true));

CREATE POLICY "Anyone can view published testimonials" ON "public"."testimonials"
  FOR SELECT
  TO "anon", "authenticated"
  USING ((is_published = true));

GRANT EXECUTE ON FUNCTION "public"."set_updated_at"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."set_updated_at"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."set_updated_at"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."set_updated_at"() TO "service_role";

REVOKE ALL ON TABLE "public"."bookings" FROM "anon";

REVOKE ALL ("additional_details") ON TABLE "public"."bookings" FROM "anon";

GRANT INSERT ("additional_details") ON TABLE "public"."bookings" TO "anon";

REVOKE ALL ("budget_range") ON TABLE "public"."bookings" FROM "anon";

GRANT INSERT ("budget_range") ON TABLE "public"."bookings" TO "anon";

REVOKE ALL ("customer_email") ON TABLE "public"."bookings" FROM "anon";

GRANT INSERT ("customer_email") ON TABLE "public"."bookings" TO "anon";

REVOKE ALL ("customer_name") ON TABLE "public"."bookings" FROM "anon";

GRANT INSERT ("customer_name") ON TABLE "public"."bookings" TO "anon";

REVOKE ALL ("customer_phone") ON TABLE "public"."bookings" FROM "anon";

GRANT INSERT ("customer_phone") ON TABLE "public"."bookings" TO "anon";

REVOKE ALL ("guest_count") ON TABLE "public"."bookings" FROM "anon";

GRANT INSERT ("guest_count") ON TABLE "public"."bookings" TO "anon";

REVOKE ALL ("requested_date") ON TABLE "public"."bookings" FROM "anon";

GRANT INSERT ("requested_date") ON TABLE "public"."bookings" TO "anon";

REVOKE ALL ("service_id") ON TABLE "public"."bookings" FROM "anon";

GRANT INSERT ("service_id") ON TABLE "public"."bookings" TO "anon";

GRANT DELETE, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."bookings" TO "anon";

REVOKE ALL ON TABLE "public"."bookings" FROM "authenticated";

REVOKE ALL ("additional_details") ON TABLE "public"."bookings" FROM "authenticated";

GRANT INSERT ("additional_details") ON TABLE "public"."bookings" TO "authenticated";

REVOKE ALL ("budget_range") ON TABLE "public"."bookings" FROM "authenticated";

GRANT INSERT ("budget_range") ON TABLE "public"."bookings" TO "authenticated";

REVOKE ALL ("customer_email") ON TABLE "public"."bookings" FROM "authenticated";

GRANT INSERT ("customer_email") ON TABLE "public"."bookings" TO "authenticated";

REVOKE ALL ("customer_name") ON TABLE "public"."bookings" FROM "authenticated";

GRANT INSERT ("customer_name") ON TABLE "public"."bookings" TO "authenticated";

REVOKE ALL ("customer_phone") ON TABLE "public"."bookings" FROM "authenticated";

GRANT INSERT ("customer_phone") ON TABLE "public"."bookings" TO "authenticated";

REVOKE ALL ("guest_count") ON TABLE "public"."bookings" FROM "authenticated";

GRANT INSERT ("guest_count") ON TABLE "public"."bookings" TO "authenticated";

REVOKE ALL ("requested_date") ON TABLE "public"."bookings" FROM "authenticated";

GRANT INSERT ("requested_date") ON TABLE "public"."bookings" TO "authenticated";

REVOKE ALL ("service_id") ON TABLE "public"."bookings" FROM "authenticated";

GRANT INSERT ("service_id") ON TABLE "public"."bookings" TO "authenticated";

GRANT DELETE, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."bookings" TO "authenticated";

REVOKE ALL ON TABLE "public"."bookings" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."bookings" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."bookings" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."gallery" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."gallery" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."gallery" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."gallery" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."services" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."services" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."services" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."services" TO "service_role";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."testimonials" TO "anon", "authenticated";

REVOKE ALL ON TABLE "public"."testimonials" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."testimonials" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."testimonials" TO "service_role";
