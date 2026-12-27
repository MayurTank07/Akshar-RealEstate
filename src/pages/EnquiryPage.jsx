import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import Breadcrumbs from "../components/Breadcrumbs";
import Enquiry from "./Enquiry";

export default function EnquiryPage() {
  return <div className="min-h-screen bg-slate-50">
    <Navbar />
    <main className="wf-container pt-28 pb-16 sm:pt-32 sm:pb-20">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Property enquiry" }]} className="mb-6 sm:mb-8" />
      <div className="grid items-start gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <section className="lg:sticky lg:top-28">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">Local property help</p>
          <h1 className="mt-4 max-w-lg text-3xl font-extrabold leading-tight tracking-tight text-slate-950 sm:text-4xl lg:text-5xl">Tell us what you need.</h1>
          <p className="mt-5 max-w-md text-base leading-7 text-slate-600">Share your preferred area and property requirements. We’ll help you explore suitable options and coordinate a visit.</p>
          <div className="mt-7 hidden max-w-md border-t border-slate-200 pt-6 lg:block">
            <h2 className="text-sm font-bold text-slate-900">What happens next?</h2>
            <ol className="mt-4 space-y-4 text-sm leading-6 text-slate-600">
              <li className="flex gap-3"><span className="font-bold text-blue-600">01</span> Our team reviews your requirement.</li>
              <li className="flex gap-3"><span className="font-bold text-blue-600">02</span> We contact you by phone or WhatsApp, as you prefer.</li>
              <li className="flex gap-3"><span className="font-bold text-blue-600">03</span> Discuss the options and arrange a property visit.</li>
            </ol>
          </div>
          <Link to="/" className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-blue-700"><ArrowLeft size={16} aria-hidden="true" />Back to home</Link>
        </section>
        <section aria-label="Your property enquiry" className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <Enquiry pageLayout />
        </section>
      </div>
      <p className="mt-8 text-center text-sm text-slate-600">Prefer to speak with us directly? <Link to="/contact" className="inline-flex min-h-11 items-center gap-1 font-semibold text-blue-700 hover:underline">Contact our team <ArrowRight size={15} aria-hidden="true" /></Link></p>
    </main>
    <Footer />
  </div>;
}
