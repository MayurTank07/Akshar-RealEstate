import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Loader2, ArrowRight, AlertCircle } from "lucide-react";
import { Link } from "react-router-dom";
import EditableDropdown from "../components/EditableDropdown";
import { publicApi } from "../services/api";
import { buildInternationalPhone, countryCodeOptions, normalizePhoneDigits } from "../utils/countryCodes";
import { captureCampaignFromUrl, trackAnalyticsEvent, trackPropertyEvent } from "../utils/analytics";
import { propertyVisitWhatsAppLink, validateEnquirerName } from "../utils/whatsapp";

const callbackInputClass = "w-full min-w-0 rounded-lg border border-gray-200 bg-white p-3 text-sm outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-600";

function CallbackFields({ visit }) {
  return <>
    <div className="grid grid-cols-2 gap-3">
      <input name="firstName" aria-label="First name" autoComplete="given-name" placeholder="First Name*" required maxLength={45} className={callbackInputClass} />
      <input name="lastName" aria-label="Last name" autoComplete="family-name" placeholder="Last Name*" required maxLength={45} className={callbackInputClass} />
    </div>
    <input name="email" aria-label="Email address" type="email" autoComplete="email" placeholder={visit ? "Email (optional, for confirmation)" : "E-mail*"} required={!visit} maxLength={254} className={callbackInputClass} />
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2">
      <div className="relative">
        <select name="countryCode" aria-label="Country code" className={`${callbackInputClass} h-full appearance-none pr-7 font-semibold text-gray-700`}>
          {countryCodeOptions.map((option) => <option key={option.label} value={option.value} aria-label={option.label}>{option.value}</option>)}
        </select>
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
      </div>
      <input name="phone" aria-label="Phone number" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="Phone number*" required pattern="[0-9]{8,15}" maxLength={15} onChange={(event) => { event.target.value = normalizePhoneDigits(event.target.value); }} className={callbackInputClass} />
    </div>
    {!visit && <>
      <label className="block text-sm font-medium text-slate-700">
        Message (optional)
        <textarea name="message" rows={3} maxLength={1000} className={`${callbackInputClass} mt-1`} placeholder="Share your questions or preferred visit time" />
      </label>
      <ContactPreference inputClass={callbackInputClass} />
      <label className="flex items-start gap-2 text-sm text-slate-600">
        <input type="checkbox" name="homeLoan" className="mt-1" /> I am interested in home loans
      </label>
    </>}
  </>;
}

function ContactPreference({ inputClass = "wf-input" }) {
  return <label className="block">Contact me by<select name="preferredContact" className={`${inputClass} mt-1`}><option value="phone">Phone call</option><option value="whatsapp">WhatsApp</option></select></label>;
}

function GeneralEnquiryFields() {
  const phoneHelpId = useId();
  const inputClass = "wf-input mt-2 min-w-0 disabled:bg-slate-50";
  const labelClass = "block min-w-0 text-sm font-semibold text-slate-700";
  return <>
    <EditableDropdown label="Property or preferred locality" name="preferredLocation" required maxLength={200}
      placeholder="Choose a locality or enter a property"
      options={["Ahmedabad", "Gandhinagar", "Viramgam", "Palaj", "Dashela", "Dhanap", "Jhakhora", "Kudasan", "Shela", "Memnagar", "Khoraj"]} />
    <div className="grid gap-5 sm:grid-cols-2">
      <label className={labelClass}>Your name <span className="font-normal text-slate-500">(optional)</span><input name="name" autoComplete="name" maxLength={80} placeholder="Your full name" className={inputClass} /></label>
      <label className={labelClass}>Contact me by<select name="preferredContact" className={inputClass}><option value="phone">Phone call</option><option value="whatsapp">WhatsApp</option></select></label>
    </div>
    <div>
      <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3">
        <label className={labelClass}>Country code<select name="countryCode" className={inputClass}>{countryCodeOptions.map(option => <option key={option.label} value={option.value} aria-label={option.label}>{option.value}</option>)}</select></label>
        <label className={labelClass}>Phone number <span className="text-blue-600" aria-hidden="true">*</span><input required name="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="Your phone number" pattern="[0-9]{8,15}" title="Enter 8 to 15 digits without the country code." maxLength={15} onChange={event => { event.target.value = normalizePhoneDigits(event.target.value); }} aria-describedby={phoneHelpId} className={inputClass} /></label>
      </div>
      <p id={phoneHelpId} className="mt-2 text-xs leading-5 text-slate-500">We’ll use this number to respond to your enquiry.</p>
    </div>
    <label className={labelClass}>Email <span className="font-normal text-slate-500">(optional)</span><input name="email" type="email" autoComplete="email" maxLength={254} placeholder="you@example.com" className={inputClass} /></label>
    <label className={labelClass}>How can we help? <span className="font-normal text-slate-500">(optional)</span><textarea name="message" rows={3} maxLength={1000} className={`${inputClass} resize-y`} placeholder="Tell us what you’re looking for or share a preferred visit time." /></label>
    <details className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <summary className="cursor-pointer text-sm font-semibold text-slate-700 focus-visible:outline-blue-600">Add property type & budget <span className="font-normal text-slate-500">(optional)</span></summary>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <EditableDropdown label="Property type" name="propertyType" placeholder="Choose or enter a property type" options={["Agricultural land", "Residential plot", "Apartment / Flat", "Bungalow / Villa", "Farm house", "Office", "Shop / Showroom", "Warehouse", "Industrial property", "Commercial land"]} />
        <EditableDropdown label="Budget" name="budget" placeholder="Choose or enter your budget" options={["Under ₹25 lakh", "₹25–50 lakh", "₹50–75 lakh", "₹75 lakh–1 crore", "₹1–2 crore", "₹2–5 crore", "₹5–10 crore", "Above ₹10 crore", "To be decided"]} />
      </div>
    </details>
  </>;
}

export default function Enquiry({ property, isModal, pageLayout = false }) {
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const formOpened = useRef(false);
  const feedback = useRef(null);
  useEffect(() => {
    if (pageLayout && (status === "sent" || error)) feedback.current?.focus();
  }, [status, error, pageLayout]);
  const submitted = status === "sent";
  const visit = Boolean(property && isModal);

  async function submit(event) {
    event.preventDefault();
    if (status !== "idle") return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const name = property ? [values.firstName.trim(), values.lastName.trim()].filter(Boolean).join(" ") : values.name.trim();
    if (property && (!values.firstName.trim() || !values.lastName.trim())) {
      setError("Enter your first and last name.");
      return;
    }
    if (!property && !values.preferredLocation.trim()) {
      setError("Enter a property or preferred locality.");
      return;
    }
    if (visit) {
      const nameError = validateEnquirerName(name);
      if (nameError || name.includes("@")) {
        setError(nameError || "Please enter your name.");
        return;
      }
      const link = propertyVisitWhatsAppLink(property, {
        customerName: name,
        countryCode: values.countryCode,
        phone: values.phone,
        siteVisit: values.siteVisit === "on",
      });
      window.location.assign(link);
      return;
    }
    const homeLoanNote = values.homeLoan === "on" ? "Interested in home loans." : "";
    const message = [values.message.trim() || (property ? "Broker callback requested." : ""), homeLoanNote].filter(Boolean).join("\n");
    if (message.length > 1000) {
      setError("Shorten your message to leave room for your home loan preference.");
      return;
    }
    setStatus("sending");
    setError("");
    try {
      const campaign = captureCampaignFromUrl();
      await publicApi.createEnquiry({
        name: name || undefined,
        email: values.email?.trim() || undefined,
        countryCode: values.countryCode,
        phone: buildInternationalPhone(values.countryCode, values.phone),
        preferredContact: values.preferredContact,
        budget: values.budget,
        preferredLocation: property?.city || property?.location || values.preferredLocation,
        propertyId: /^[a-f\d]{24}$/i.test(property?._id || "") ? property._id : undefined,
        propertyTitle: property?.title,
        propertyType: property?.type || values.propertyType,
        marketingConsent: values.marketingConsent === "on",
        landingPage: campaign.landingPage,
        campaignSource: campaign.landingSource || campaign.utmSource,
        message,
        source: property ? "property-detail" : "website",
      });
      if (property) trackPropertyEvent("inquiry_form_submitted", property, { formType: "property-detail-sidebar" });
      else trackAnalyticsEvent("inquiry_form_submitted", { metadata: { formType: "general-enquiry" } });
      setStatus("sent");
    } catch (err) {
      setStatus("idle");
      setError(pageLayout && err.message === "Failed to fetch" ? "We couldn’t send your enquiry. Your details are still here — please check your connection and try again." : err.message || "Please try again.");
    }
  }
  if (pageLayout && submitted) return <div ref={feedback} tabIndex={-1} role="status" className="scroll-mt-28 py-10 text-center outline-none">
    <span className="mx-auto grid size-14 place-items-center rounded-full bg-emerald-50 text-emerald-700"><Check aria-hidden="true" size={28} /></span>
    <h2 className="mt-5 text-2xl font-bold text-slate-950">Thank you. Your enquiry is sent.</h2>
    <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-600">Our team will contact you using your selected contact method to discuss your requirement.</p>
    <Link to="/properties" className="wf-btn wf-btn-primary mt-7">Browse properties <ArrowRight size={17} aria-hidden="true" /></Link>
    <Link to="/" className="mt-5 block text-sm font-semibold text-blue-700 hover:underline">Back to home</Link>
  </div>;
  return <form id={isModal ? undefined : "contact-form"} onSubmit={submit} onFocus={() => {
    if (!property || visit || formOpened.current) return;
    formOpened.current = true;
    trackPropertyEvent("inquiry_form_opened", property, { formType: "property-detail-sidebar" });
  }} aria-busy={status === "sending"} className={property ? "space-y-4" : pageLayout ? "space-y-5" : "space-y-4 p-2"}>
    <h2 className={property ? "pr-9 font-bold text-gray-900" : "text-xl font-bold"}>
      {visit ? "Property enquiry on WhatsApp" : property ? "Please share your contact details" : "Enquire about a property"}
    </h2>
    {pageLayout && <p className="text-sm leading-6 text-slate-500">Only your preferred locality and phone number are required.</p>}
    {visit && <p className="text-sm text-slate-600">{property.title} · {property.propertyCode}</p>}
    <fieldset disabled={submitted || status === "sending"} className={`min-w-0 ${pageLayout ? "space-y-5" : "space-y-4"}`}>
      {property ? <CallbackFields visit={visit} /> : <GeneralEnquiryFields />}
      {visit && (
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" name="siteVisit" className="size-4 accent-blue-600" />
          I’d also like to arrange a site visit
        </label>
      )}
      {!visit && <label className="flex items-start gap-3 text-sm leading-6 text-slate-600"><input type="checkbox" name="marketingConsent" className="mt-1 size-4 shrink-0 accent-blue-600" /> Send me other property offers via my preferred contact method.</label>}
    </fieldset>
    {error && <p ref={feedback} tabIndex={-1} role="alert" className="scroll-mt-28 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 outline-none"><AlertCircle size={18} className="shrink-0" aria-hidden="true" />{error}</p>}
    <div>
      {!submitted && (
        <button type="submit" disabled={status === "sending"} className={`wf-btn wf-btn-primary${property || pageLayout ? " w-full" : ""}`}>
          {status === "sending" && <Loader2 size={16} aria-hidden="true" className="animate-spin" />}
          {visit ? "Continue to WhatsApp" : status === "sending" ? "Sending…" : property ? "Request Broker Callback" : "Send enquiry"}
        </button>
      )}
      <div role="status">
        {submitted && (
          <>
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200">
              <Check size={16} aria-hidden="true" />
              Enquiry submitted
            </span>
            <p className="mt-2 text-sm text-slate-600">Our team will contact you.</p>
          </>
        )}
      </div>
    </div>
    {pageLayout && <p className="text-center text-xs leading-5 text-slate-500">By sending, you agree to be contacted about this enquiry. <Link to="/privacy-policy" className="text-blue-700 underline underline-offset-2">Privacy policy</Link></p>}
  </form>;
}
