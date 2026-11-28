import { useState, useEffect } from "react";
import { Turnstile } from "@marsidev/react-turnstile";
import services from "../../data/services";
import { supabase } from "../../lib/supabase";

export default function BookingForm({ selectedService, setSelectedService }) {
  const WHATSAPP_NUMBER = "254796742028";

  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileKey, setTurnstileKey] = useState(0);

  const [status, setStatus] = useState("idle");
  const [errorMessage, setErrorMessage] = useState("");

  // Automatically clear success and error messages after five seconds.
  useEffect(() => {
    if (status !== "success" && status !== "error") return;

    const timer = setTimeout(() => {
      setStatus("idle");
      setErrorMessage("");
    }, 5000);

    return () => clearTimeout(timer);
  }, [status]);

  // Submit enquiry to the Supabase Edge Function.
  async function submit(e) {
    e.preventDefault();

    if (!turnstileToken) {
      setStatus("error");
      setErrorMessage("Please complete the security verification.");
      return;
    }

    const form = e.currentTarget;
    const formData = new FormData(form);

    const enquiry = {
      name: formData.get("name"),
      phone: formData.get("phone"),
      email: formData.get("email"),
      service: formData.get("service"),
      date: formData.get("date"),
      guests: formData.get("guests"),
      budget: formData.get("budget"),
      details: formData.get("details"),
      website: formData.get("website"),
      turnstileToken,
    };

    setStatus("sending");
    setErrorMessage("");

    try {
      const { data, error } = await supabase.functions.invoke(
        "submit-enquiry",
        {
          body: enquiry,
        },
      );

      if (error) {
        console.error("Supabase enquiry error:", error);
        throw new Error("Unable to submit your enquiry. Please try again.");
      }

      if (!data || !data.message) {
        throw new Error(
          data?.error || "The server did not confirm your enquiry.",
        );
      }

      setStatus("success");

      form.reset();
      setSelectedService("");
    } catch (error) {
      console.error("Enquiry submission failed:", error);

      setStatus("error");
      setErrorMessage(
        error.message || "Something went wrong. Please try again.",
      );
    } finally {
      // Turnstile tokens are single-use. Refresh the widget.
      setTurnstileToken("");
      setTurnstileKey((previous) => previous + 1);
    }
  }

  // Open WhatsApp with the customer's enquiry details.
  function sendViaWhatsApp(e) {
    e.preventDefault();

    const form = e.currentTarget.closest("form");

    if (!form.reportValidity()) return;

    const data = new FormData(form);

    const enquiryMessage = [
      "Hello Estelle's Kitchen! I'd like to enquire about a culinary experience.",
      "",
      `Name: ${data.get("name")}`,
      `Phone: ${data.get("phone")}`,
      `Service: ${data.get("service")}`,
      `Date: ${data.get("date") || "Flexible"}`,
      `Guests: ${data.get("guests") || "Not sure yet"}`,
      `Budget: ${data.get("budget") || "Not sure yet"}`,
      `Details: ${data.get("details") || "None provided"}`,
    ].join("\n");

    const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
      enquiryMessage,
    )}`;

    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <form className="form" onSubmit={submit}>
      {/* Honeypot field for basic spam detection */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: "-10000px",
          width: "1px",
          height: "1px",
          overflow: "hidden",
        }}
      >
        <label htmlFor="enquiry-website">Leave this field empty</label>

        <input
          id="enquiry-website"
          name="website"
          type="text"
          tabIndex="-1"
          autoComplete="off"
        />
      </div>

      {/* Cloudflare Turnstile verification */}
      <div className="field full">
        <Turnstile
          key={turnstileKey}
          siteKey={import.meta.env.VITE_TURNSTILE_SITE_KEY}
          onSuccess={(token) => setTurnstileToken(token)}
          onExpire={() => setTurnstileToken("")}
          onError={() => setTurnstileToken("")}
        />
      </div>

      <div className="field">
        <label htmlFor="enquiry-name">Name *</label>
        <input id="enquiry-name" name="name" required placeholder="Full name" />
      </div>

      <div className="field">
        <label htmlFor="enquiry-phone">Phone / WhatsApp *</label>
        <input
          id="enquiry-phone"
          name="phone"
          type="tel"
          required
          placeholder="07xx xxx xxx"
        />
      </div>

      <div className="field">
        <label htmlFor="enquiry-email">Email Address *</label>
        <input
          id="enquiry-email"
          name="email"
          type="email"
          required
          placeholder="yourname@example.com"
        />
      </div>

      <div className="field">
        <label htmlFor="enquiry-service">Experience *</label>
        <select
          id="enquiry-service"
          name="service"
          value={selectedService}
          onChange={(e) => setSelectedService(e.target.value)}
          required
        >
          <option value="">Select a service</option>

          {services.map((service) => (
            <option key={service.title} value={service.title}>
              {service.title}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="enquiry-date">Preferred date</label>
        <input id="enquiry-date" type="date" name="date" />
      </div>

      <div className="field">
        <label htmlFor="enquiry-guests">Number of guests</label>
        <select id="enquiry-guests" name="guests">
          <option>Not sure yet</option>
          <option>1–2</option>
          <option>3–6</option>
          <option>7–12</option>
          <option>13–25</option>
          <option>26+</option>
        </select>
      </div>

      <div className="field">
        <label htmlFor="enquiry-budget">Estimated budget (KSh)</label>
        <select id="enquiry-budget" name="budget">
          <option>Not sure yet</option>
          <option>Under 10,000</option>
          <option>10,000–25,000</option>
          <option>25,000–50,000</option>
          <option>50,000–100,000</option>
          <option>100,000+</option>
        </select>
      </div>

      <div className="field full">
        <label htmlFor="enquiry-details">Tell us a little more</label>

        <textarea
          id="enquiry-details"
          name="details"
          rows="4"
          placeholder="Occasion, location, food preferences, dietary requirements..."
        />
      </div>

      <button
        className="btn gold full"
        type="submit"
        disabled={status === "sending" || !turnstileToken}
      >
        {status === "sending" ? "Sending enquiry..." : "Submit Enquiry ↗"}
      </button>

      <button
        className="btn outline-dark full"
        type="button"
        onClick={sendViaWhatsApp}
      >
        Enquire via WhatsApp ↗
      </button>

      {status === "success" && (
        <div className="result full success-message" role="status">
          <p>
            Thank you! Your enquiry has been submitted successfully. Estelle's
            Kitchen will be in touch.
          </p>
        </div>
      )}

      {status === "error" && (
        <div className="result full" role="alert">
          <p>{errorMessage}</p>
          <p>You can also send your enquiry directly through WhatsApp.</p>
        </div>
      )}

      <p className="note full">
        Your enquiry is sent directly to Estelle's Kitchen. Alternatively, use
        WhatsApp to contact us.
      </p>
    </form>
  );
}
