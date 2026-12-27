import { useRef, useState } from "react";
import { Check, ChevronDown, Loader2 } from "lucide-react";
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
  return <>
    <label className="block">Property or preferred locality<input required name="preferredLocation" className="wf-input mt-1" /></label>
    <label className="block">Name (optional)<input name="name" autoComplete="name" maxLength={80} className="wf-input mt-1" /></label>
    <div className="flex gap-2">
      <label>Country<select name="countryCode" className="wf-input mt-1">{countryCodeOptions.map(option => <option key={option.label} value={option.value}>{option.label}</option>)}</select></label>
      <label className="min-w-0 flex-1">Phone number<input required name="phone" type="tel" autoComplete="tel-national" pattern="[0-9]{8,15}" maxLength={15} className="wf-input mt-1" /></label>
    </div>
    <label className="block">Email (optional, for confirmation)<input name="email" type="email" autoComplete="email" maxLength={254} className="wf-input mt-1" /></label>
    <label className="block">Message (optional)<textarea name="message" rows={4} maxLength={1000} className="wf-input mt-1" placeholder="Share your questions or preferred visit time" /></label>
    <ContactPreference />
    <details><summary className="cursor-pointer text-sm font-semibold">Add preferences (optional)</summary>
      <label className="mt-2 block">Property type<input name="propertyType" className="wf-input mt-1" maxLength={80} /></label>
      <label className="mt-2 block">Budget<input name="budget" className="wf-input mt-1" maxLength={80} /></label>
    </details>
  </>;
}

export default function Enquiry({ property, isModal }) {
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const formOpened = useRef(false);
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
      setError(err.message || "Please try again.");
    }
  }
  return <form id={isModal ? undefined : "contact-form"} onSubmit={submit} onFocus={() => {
    if (!property || visit || formOpened.current) return;
    formOpened.current = true;
    trackPropertyEvent("inquiry_form_opened", property, { formType: "property-detail-sidebar" });
  }} className={property ? "space-y-4" : isModal ? "space-y-4 p-2" : "mx-auto max-w-lg space-y-4 px-5 py-12"}>
    <h2 className={property ? "pr-9 font-bold text-gray-900" : "text-xl font-bold"}>
      {visit ? "Property enquiry on WhatsApp" : property ? "Please share your contact details" : "Enquire about a property"}
    </h2>
    {visit && <p className="text-sm text-slate-600">{property.title} · {property.propertyCode}</p>}
    <fieldset disabled={submitted || status === "sending"} className="min-w-0 space-y-4">
      {property ? <CallbackFields visit={visit} /> : <GeneralEnquiryFields />}
      {visit && (
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" name="siteVisit" className="size-4 accent-blue-600" />
          I’d also like to arrange a site visit
        </label>
      )}
      {!visit && <label className="flex gap-2 text-sm"><input type="checkbox" name="marketingConsent" /> Send me other property offers via my preferred contact method.</label>}
    </fieldset>
    <div>
      {!submitted && (
        <button type="submit" disabled={status === "sending"} className={`wf-btn wf-btn-primary${property ? " w-full" : ""}`}>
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
    {error && <p role="alert">{error}</p>}
  </form>;
}
