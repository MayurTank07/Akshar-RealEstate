// pages/Home.jsx
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Navbar from "../components/Navbar";
import Hero from "../components/Hero";
import Properties from "../components/Properties";
import Footer from "../components/Footer";
import Testimonials from "../components/Testimonials";
import PriorityLocationLinks from "../components/PriorityLocationLinks";
import StructuredData from "../components/StructuredData";
import useSiteContent from "../hooks/useSiteContent";
import { buildBusinessSchemas } from "../utils/structuredData";


export default function Home() {
  const [inventory, setInventory] = useState(null);
  const siteContent = useSiteContent();
  const schema = useMemo(
    () => buildBusinessSchemas({ path: "/", pageName: "Home", contact: siteContent.contactContent }),
    [siteContent.contactContent]
  );

  return (
    <div className="home-page">
      <StructuredData id="home-business" schema={schema} />
      <Navbar />
      <main className="home-motion">
        <Hero />
        <Properties onInventory={setInventory} />
        <section id="what-we-do" className="scroll-mt-24 bg-white py-14 sm:py-20">
          <div className="wf-container grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:items-center lg:gap-16">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-blue-600">Local property help</p>
              <h2 className="mt-2 max-w-xl text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">Find the right listing, then see it in person.</h2>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">Share your preferred area, property type and budget. We can help narrow the options and coordinate a visit.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/enquiry" className="wf-btn wf-btn-primary">Tell us what you need <ArrowRight size={18} /></Link>
                <Link to="/services" className="wf-btn wf-btn-secondary">How we help</Link>
              </div>
            </div>
            <ol className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-slate-50 px-5 sm:px-7">
              {[
                ["01", "Choose a location", "Browse current listings by city and locality."],
                ["02", "Compare the details", "Check area, asking price and availability."],
                ["03", "Request a visit", "Ask about a specific property before you travel."],
              ].map(([number, title, description]) => (
                <li key={number} className="flex gap-4 py-5">
                  <span className="text-sm font-extrabold text-blue-600">{number}</span>
                  <div><h3 className="font-bold text-slate-950">{title}</h3><p className="mt-1 text-sm leading-relaxed text-slate-600">{description}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </section>
        <Testimonials />
        <PriorityLocationLinks inventory={inventory} />
      </main>
      <Footer />
    </div>
  );
}
