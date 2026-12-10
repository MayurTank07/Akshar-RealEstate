import { useMemo } from "react";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import Breadcrumbs from "../components/Breadcrumbs";
import StructuredData from "../components/StructuredData";
import useSiteContent from "../hooks/useSiteContent";
import { defaultContactContent } from "../config/navigationContent";
import { DEFAULT_WHATSAPP_MESSAGE, generateWhatsAppLink } from "../utils/whatsapp";
import { buildBusinessSchemas } from "../utils/structuredData";
import { trackAnalyticsEvent } from "../utils/analytics";

export default function Contact() {
  const siteContent = useSiteContent();
  const contact = useMemo(
    () => ({ ...defaultContactContent, ...(siteContent.contactContent || {}) }),
    [siteContent.contactContent]
  );
  const whatsappLink = generateWhatsAppLink(contact.whatsapp || import.meta.env.VITE_WHATSAPP_NUMBER, DEFAULT_WHATSAPP_MESSAGE);
  const schema = useMemo(
    () => buildBusinessSchemas({ path: "/contact", pageName: "Contact Akshar Estate", contact }),
    [contact]
  );
  return (
    <div className="min-h-screen bg-slate-50">
      <StructuredData id="contact-business" schema={schema} />
      <Navbar />
      <main className="wf-container grid min-h-[70vh] gap-8 pt-32 pb-16 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
        <section className="min-w-0">
          <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Contact Us" }]} className="mb-6" />
          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-blue-600">Contact</p>
          <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">{contact.title}</h1>
          <p className="mt-4 max-w-xl text-slate-600">{contact.subtitle}</p>
        </section>
        <section className="wf-card min-w-0 p-4 shadow-xl sm:p-6">
          <div className="grid gap-4">
            <ContactItem icon={MapPin} label="Office" value={contact.address} />
            <ContactItem icon={Phone} label="Phone" value={contact.phone} href={`tel:${String(contact.phone || "").replace(/[^+\d]/g, "")}`} />
            {contact.secondaryPhone && <ContactItem icon={Phone} label="Alternate Phone" value={contact.secondaryPhone} href={`tel:${String(contact.secondaryPhone).replace(/[^+\d]/g, "")}`} />}
            <ContactItem icon={MessageCircle} label="WhatsApp" value={contact.whatsapp} href={whatsappLink} />
            <ContactItem icon={Mail} label="Email" value={contact.email} href={`mailto:${contact.email}`} />
            <ContactItem icon={Clock} label="Office Timing" value={contact.officeTiming} />
          </div>
          {whatsappLink && (
            <a
              href={whatsappLink}
              target="_blank"
              rel="noreferrer"
              onClick={() => {
                trackAnalyticsEvent("whatsapp_button_clicked", { metadata: { formType: "contact-page" } });
                trackAnalyticsEvent("supervisor_contacted", { metadata: { formType: "contact-page-whatsapp" } });
              }}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/20 transition hover:-translate-y-0.5 hover:bg-emerald-600"
            >
              <MessageCircle size={18} />
              Chat with us on WhatsApp
            </a>
          )}
          {(contact.mapEmbed || contact.mapLink) && (
            <div className="mt-5 overflow-hidden rounded-2xl border border-slate-100 bg-slate-50">
              {contact.mapEmbed ? (
                <iframe title="Akshar Estate office map" src={contact.mapEmbed} className="h-72 w-full" loading="lazy" />
              ) : (
                <a className="block p-5 text-sm font-bold text-blue-600" href={contact.mapLink} target="_blank" rel="noreferrer" onClick={() => trackAnalyticsEvent("map_opened", { metadata: { mapProvider: "google-maps-link" } })}>Open location in Google Maps</a>
              )}
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}

function ContactItem({ icon: Icon, label, value, href }) {
  return (
    <div className="flex min-w-0 items-start gap-3 rounded-xl bg-slate-50 p-3 sm:gap-4 sm:p-4">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
        <Icon size={20} />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-bold text-slate-500">{label}</span>
        {href ? <a className="mt-1 block break-words font-semibold text-blue-700 underline-offset-2 hover:underline focus-visible:underline [overflow-wrap:anywhere]" href={href} {...(href.startsWith("https:") ? { target: "_blank", rel: "noreferrer" } : {})}>{value}</a>
          : <span className="mt-1 block break-words font-semibold text-slate-950 [overflow-wrap:anywhere]">{value}</span>}
      </span>
    </div>
  );
}
