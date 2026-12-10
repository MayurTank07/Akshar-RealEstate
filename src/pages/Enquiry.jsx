import { useState } from "react";
import { publicApi } from "../services/api";
import { buildInternationalPhone, countryCodeOptions } from "../utils/countryCodes";
import { captureCampaignFromUrl, trackAnalyticsEvent } from "../utils/analytics";

export default function Enquiry({ property, isModal, onSubmitted }) {
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    if (status === "sending") return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setStatus("sending");
    setError("");
    try {
      const campaign = captureCampaignFromUrl();
      await publicApi.createEnquiry({
        ...values,
        name: values.name.trim() || undefined,
        phone: buildInternationalPhone(values.countryCode, values.phone),
        preferredLocation: property?.location || values.preferredLocation,
        propertyId: property?._id,
        propertyTitle: property?.title,
        propertyType: property?.type || values.propertyType,
        marketingConsent: values.marketingConsent === "on",
        landingPage: campaign.landingPage,
        campaignSource: campaign.landingSource || campaign.utmSource,
        message: [`Reply by ${values.preferredContact}.`, values.requirements].filter(Boolean).join(" "),
        source: property ? "property-detail" : "website",
      });
      trackAnalyticsEvent("inquiry_form_submitted", { propertySlug: property?.slug, metadata: { formType: property ? "property-detail-sidebar" : "general-enquiry" } });
      setStatus("sent");
      onSubmitted?.();
    } catch (err) {
      setStatus("idle");
      setError(err.message || "Please try again.");
    }
  }
  if (status === "sent") return <p role="status" className="p-6 font-semibold">Enquiry received. Our team will contact you.</p>;
  return <form id="contact-form" onSubmit={submit} className={property || isModal ? "space-y-4 p-2" : "mx-auto max-w-lg space-y-4 px-5 py-12"}>
    <h2 className="text-xl font-bold">Enquire about {property ? "this property" : "a property"}</h2>
    {property ? <p>{property.title}</p> : <label className="block">Property or preferred locality<input required name="preferredLocation" className="wf-input mt-1" /></label>}
    <label className="block">Contact me by<select name="preferredContact" className="wf-input mt-1"><option value="phone">Phone call</option><option value="whatsapp">WhatsApp</option></select></label>
    <div className="flex gap-2">
      <label>Country<select name="countryCode" className="wf-input mt-1">{countryCodeOptions.map(option => <option key={option.label} value={option.value}>{option.label}</option>)}</select></label>
      <label className="min-w-0 flex-1">Phone number<input required name="phone" type="tel" autoComplete="tel-national" pattern="[0-9]{8,15}" maxLength={15} className="wf-input mt-1" /></label>
    </div>
    <label className="block">Name (optional)<input name="name" autoComplete="name" maxLength={80} className="wf-input mt-1" /></label>
    {!property && <details><summary className="cursor-pointer text-sm font-semibold">Add preferences (optional)</summary>
      <label className="mt-2 block">Property type<input name="propertyType" className="wf-input mt-1" maxLength={80} /></label>
      <label className="mt-2 block">Budget<input name="budget" className="wf-input mt-1" maxLength={80} /></label>
      <label className="mt-2 block">Requirements or timeline<textarea name="requirements" className="wf-input mt-1" maxLength={700} /></label>
    </details>}
    <label className="flex gap-2 text-sm"><input type="checkbox" name="marketingConsent" /> Send me other property offers via my preferred contact method.</label>
    <button disabled={status === "sending"} className="wf-btn wf-btn-primary">{status === "sending" ? "Sending…" : "Send enquiry"}</button>
    {error && <p role="alert">{error}</p>}
  </form>;
}
