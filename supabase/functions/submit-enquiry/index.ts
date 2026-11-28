import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

const allowedOrigins = [
  "http://localhost:5173",
  "https://otienosylvery.github.io",
];

const allowedHostnames = ["localhost", "otienosylvery.github.io"];

const MAX_REQUEST_SIZE = 10_000;

// --------------------------------------------------
// CORS AND RESPONSE HELPERS
// --------------------------------------------------

const getCorsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin":
    origin && allowedOrigins.includes(origin) ? origin : "null",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  Vary: "Origin",
});

const jsonResponse = (
  body: object,
  status = 200,
  origin: string | null = null,
) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...getCorsHeaders(origin),
      "Content-Type": "application/json",
    },
  });

// --------------------------------------------------
// PHONE NUMBER NORMALIZATION
// --------------------------------------------------

function normalizePhoneNumber(phone: string): string | null {
  const input = phone.trim();
  let digits = input.replace(/\D/g, "");

  // Convert international 00 prefix first.
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    // Kenyan local mobile format: 07... or 01...
    if (!/^0[17]\d{8}$/.test(digits)) {
      return null;
    }

    digits = `254${digits.slice(1)}`;
  }

  // Validate Kenyan mobile numbers.
  if (digits.startsWith("254")) {
    return /^254[17]\d{8}$/.test(digits) ? digits : null;
  }

  // Other international numbers must include
  // an explicit + or 00 international prefix.
  const hasInternationalPrefix =
    input.startsWith("+") || input.startsWith("00");

  if (!hasInternationalPrefix) {
    return null;
  }

  // Basic E.164 structural validation.
  // Full international numbering-plan validation
  // would require a dedicated numbering library.
  if (!/^[1-9]\d{7,14}$/.test(digits)) {
    return null;
  }

  return digits;
}

// --------------------------------------------------
// HMAC RATE-LIMIT IDENTIFIER
// --------------------------------------------------

async function createPhoneIdentifierHash(
  phone: string,
  secret: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    {
      name: "HMAC",
      hash: "SHA-256",
    },
    false,
    ["sign"],
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(phone),
  );

  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

// --------------------------------------------------
// EDGE FUNCTION
// --------------------------------------------------

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");

  // Check browser request origin.
  if (origin && !allowedOrigins.includes(origin)) {
    return jsonResponse({ error: "Origin not allowed." }, 403, origin);
  }

  // Handle browser preflight.
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: getCorsHeaders(origin),
    });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405, origin);
  }

  try {
    // --------------------------------------------------
    // REQUEST SIZE VALIDATION
    // --------------------------------------------------

    const contentLength = Number(req.headers.get("content-length") || 0);

    if (
      !Number.isFinite(contentLength) ||
      contentLength < 0 ||
      contentLength > MAX_REQUEST_SIZE
    ) {
      return jsonResponse({ error: "Request is too large." }, 413, origin);
    }

    if (!req.body) {
      return jsonResponse({ error: "Request body is required." }, 400, origin);
    }

    const reader = req.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalSize = 0;

    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      totalSize += value.length;

      if (totalSize > MAX_REQUEST_SIZE) {
        await reader.cancel();

        return jsonResponse({ error: "Request is too large." }, 413, origin);
      }

      chunks.push(value);
    }

    const combined = new Uint8Array(totalSize);
    let offset = 0;

    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.length;
    }

    // --------------------------------------------------
    // JSON VALIDATION
    // --------------------------------------------------

    let body: Record<string, unknown>;

    try {
      const parsed: unknown = JSON.parse(new TextDecoder().decode(combined));

      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return jsonResponse({ error: "Invalid request format." }, 400, origin);
      }

      body = parsed as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: "Invalid JSON." }, 400, origin);
    }

    // --------------------------------------------------
    // SUPABASE SERVER CONFIGURATION
    // --------------------------------------------------

    const SUPABASE_URL =
      Deno.env.get("SUPABASE_URL") || Deno.env.get("LOCAL_SUPABASE_URL");

    const SUPABASE_SERVICE_ROLE_KEY =
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
      Deno.env.get("LOCAL_SUPABASE_SERVICE_ROLE_KEY");

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      console.error("Missing Supabase server configuration.");

      return jsonResponse(
        { error: "Server configuration error." },
        500,
        origin,
      );
    }

    const supabase = createClient(
      SUPABASE_URL, 
      SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    // --------------------------------------------------
    // EXTRACT FORM FIELDS
    // --------------------------------------------------

    const name = typeof body.name === "string" ? body.name.trim() : "";

    const email = typeof body.email === "string" ? body.email.trim() : "";

    const phone = typeof body.phone === "string" ? body.phone.trim() : "";

    const serviceName =
      typeof body.service === "string" ? body.service.trim() : "";

    const date = typeof body.date === "string" ? body.date.trim() : "";

    const guests = typeof body.guests === "string" ? body.guests.trim() : "";

    const budget = typeof body.budget === "string" ? body.budget.trim() : "";

    const details = typeof body.details === "string" ? body.details.trim() : "";

    const website = typeof body.website === "string" ? body.website.trim() : "";

    const turnstileToken =
      typeof body.turnstileToken === "string" ? body.turnstileToken.trim() : "";

    // --------------------------------------------------
    // HONEYPOT SPAM PROTECTION
    // --------------------------------------------------

    if (website) {
      return jsonResponse(
        { error: "Unable to process this submission." },
        400,
        origin,
      );
    }

    // --------------------------------------------------
    // TURNSTILE SERVER-SIDE VERIFICATION
    // --------------------------------------------------

    const turnstileSecret = Deno.env.get("TURNSTILE_SECRET_KEY");

    if (!turnstileSecret) {
      console.error("Turnstile secret is missing.");

      return jsonResponse(
        { error: "Server security configuration error." },
        500,
        origin,
      );
    }

    if (!turnstileToken || turnstileToken.length > 2048) {
      return jsonResponse(
        { error: "Please complete the security verification." },
        400,
        origin,
      );
    }

    try {
      const verificationResponse = await fetch(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            secret: turnstileSecret,
            response: turnstileToken,
          }),
          signal: AbortSignal.timeout(8000),
        },
      );

      if (!verificationResponse.ok) {
        const responseDetails = await verificationResponse.text();

        console.error(
          "Turnstile verification service returned:",
          verificationResponse.status,
          responseDetails.slice(0, 500),
        );

        return jsonResponse(
          {
            error: "Security verification is temporarily unavailable.",
          },
          503,
          origin,
        );
      }

      const verification = await verificationResponse.json();

      if (
        verification.success !== true ||
        !allowedHostnames.includes(verification.hostname)
      ) {
        console.warn(
          "Turnstile verification rejected:",
          verification["error-codes"],
        );

        return jsonResponse(
          {
            error: "Security verification failed. Please try again.",
          },
          400,
          origin,
        );
      }
    } catch (error) {
      console.error("Turnstile verification error:", error);

      return jsonResponse(
        {
          error: "Security verification is temporarily unavailable.",
        },
        503,
        origin,
      );
    }

    // --------------------------------------------------
    // REQUIRED FIELD VALIDATION
    // --------------------------------------------------

    if (!name || !phone || !serviceName) {
      return jsonResponse(
        { error: "Name, phone and service are required." },
        400,
        origin,
      );
    }

    // --------------------------------------------------
    // FIELD LENGTH VALIDATION
    // --------------------------------------------------

    if (
      name.length > 120 ||
      phone.length > 30 ||
      email.length > 254 ||
      serviceName.length > 120 ||
      details.length > 3000 ||
      guests.length > 100 ||
      budget.length > 100
    ) {
      return jsonResponse(
        { error: "One or more fields are too long." },
        400,
        origin,
      );
    }

    // --------------------------------------------------
    // PHONE VALIDATION AND NORMALIZATION
    // --------------------------------------------------

    const normalizedPhone = normalizePhoneNumber(phone);

    if (!normalizedPhone) {
      return jsonResponse(
        { error: "Please provide a valid phone number." },
        400,
        origin,
      );
    }

    // --------------------------------------------------
    // EMAIL VALIDATION
    // --------------------------------------------------

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse(
        { error: "Please provide a valid email address." },
        400,
        origin,
      );
    }

    // --------------------------------------------------
    // DATE VALIDATION
    // --------------------------------------------------

    if (date && date.toLowerCase() !== "flexible") {
      const parsedDate = new Date(`${date}T00:00:00.000Z`);

      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== date
      ) {
        return jsonResponse({ error: "Invalid preferred date." }, 400, origin);
      }
    }

    // --------------------------------------------------
    // FIND SELECTED ACTIVE SERVICE
    // --------------------------------------------------

    const { data: service, error: serviceError } = await supabase
      .from("services")
      .select("id")
      .eq("name", serviceName)
      .eq("is_active", true)
      .maybeSingle();

    if (serviceError) {
      console.error("Service lookup failed:", serviceError.message);

      return jsonResponse(
        { error: "Unable to process the selected service." },
        500,
        origin,
      );
    }

    if (!service) {
      return jsonResponse(
        { error: "Selected service is unavailable." },
        400,
        origin,
      );
    }

    // --------------------------------------------------
    // SERVER-SIDE CONTACT RATE LIMITING
    // --------------------------------------------------

    const rateLimitSecret = Deno.env.get("RATE_LIMIT_HMAC_SECRET");

    if (!rateLimitSecret) {
      console.error("Rate-limit HMAC secret is missing.");

      return jsonResponse(
        { error: "Server configuration error." },
        503,
        origin,
      );
    }

    try {
      const identifierHash = await createPhoneIdentifierHash(
        normalizedPhone,
        rateLimitSecret,
      );

      const { data: allowed, error: rateLimitError } = await supabase.rpc(
        "consume_enquiry_contact_rate_limit",
        {
          p_identifier_hash: identifierHash,
          p_max_requests: 3,
          p_window_seconds: 600,
        },
      );

      if (rateLimitError) {
        console.error("Rate-limit check failed:", rateLimitError.message);

        return jsonResponse(
          {
            error: "Submission service is temporarily unavailable.",
          },
          503,
          origin,
        );
      }

      if (allowed !== true) {
        return jsonResponse(
          {
            error: "Too many enquiries. Please wait before trying again.",
          },
          429,
          origin,
        );
      }
    } catch (error) {
      console.error("Rate-limit processing failed:", error);

      return jsonResponse(
        {
          error: "Submission service is temporarily unavailable.",
        },
        503,
        origin,
      );
    }

    // --------------------------------------------------
    // NORMALIZE AND VALIDATE REQUESTED DATE
    // --------------------------------------------------

    const requestedDate =
      !date || date.trim().toLowerCase() === "flexible" ? null : date.trim();

    if (requestedDate) {
      const parsedDate = new Date(`${requestedDate}T00:00:00.000Z`);

      const validDate =
        /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) &&
        !Number.isNaN(parsedDate.getTime()) &&
        parsedDate.toISOString().slice(0, 10) === requestedDate;

      if (!validDate) {
        return jsonResponse(
          { error: "Please provide a valid requested date." },
          400,
          origin,
        );
      }
    }

    // --------------------------------------------------
    // SAVE ENQUIRY
    // --------------------------------------------------

    const { error: enquiryError } = await supabase.from("enquiries").insert({
      service_id: service.id,
      customer_name: name,
      customer_email: email || null,
      customer_phone: normalizedPhone,
      preferred_date: requestedDate,
      requirements: {
        guest_count: guests || "Not sure yet",
        budget_range: budget || "Not sure yet",
        additional_details: details || null,
      },
      source: "website",
    });

    if (enquiryError) {
      console.error("Enquiry insertion failed:", enquiryError.message);

      return jsonResponse(
        { error: "Unable to save your enquiry." },
        500,
        origin,
      );
    }

    // --------------------------------------------------
    // SUCCESS RESPONSE
    // --------------------------------------------------

    return jsonResponse(
      {
        message: "Your enquiry has been received.",
      },
      201,
      origin,
    );
  } catch (error) {
    console.error("Unexpected enquiry error:", error);

    return jsonResponse(
      { error: "An unexpected error occurred." },
      500,
      origin,
    );
  }
});
