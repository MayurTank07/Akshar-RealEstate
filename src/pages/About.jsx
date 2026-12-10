import { useMemo } from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Breadcrumbs from '../components/Breadcrumbs';
import CertificationsSection from '../components/CertificationsSection';
import StructuredData from '../components/StructuredData';
import useSiteContent from '../hooks/useSiteContent';
import { defaultAboutContent } from '../config/navigationContent';
import { buildBusinessSchemas } from '../utils/structuredData';
import { responsiveImageProps } from '../utils/imageSeo';

const AboutUs = () => {
  const siteContent = useSiteContent();
  const about = { ...defaultAboutContent, ...(siteContent.aboutContent || {}) };
  const features = Array.isArray(about.features) && about.features.length ? about.features : defaultAboutContent.features;
  const schema = useMemo(
    () => buildBusinessSchemas({ path: '/about', pageName: 'About Akshar Estate', contact: siteContent.contactContent }),
    [siteContent.contactContent]
  );

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans">
      <StructuredData id="about-business" schema={schema} />
      <Navbar />

      <div className="pt-32 px-6 max-w-7xl mx-auto">
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'About Us' }]} className="mb-5" />
      </div>

      {/* Hero Section */}
      <section className="pt-8 pb-14 px-6 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row items-end justify-between gap-8">
          <div className="md:w-2/3">
            <div className="mb-6 inline-flex rounded-full border border-blue-100 bg-blue-50 px-5 py-2.5 text-sm font-black uppercase tracking-[0.18em] text-blue-700 shadow-sm sm:text-base">
              Since 2006
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight leading-tight text-slate-950 sm:text-5xl md:text-6xl">About <span className="text-blue-600">Akshar Estate</span></h1>
          </div>
          <div className="md:w-1/3 pb-2 border-l-2 border-blue-600 pl-6">
            <p className="text-slate-500 text-lg leading-relaxed">
              {about.subtitle}
            </p>
          </div>
        </div>
      </section>

      {/* Image Showcase */}
      <section className="px-6 max-w-7xl mx-auto">
        <div className="h-[500px] w-full bg-slate-200 rounded-2xl overflow-hidden relative group">
          <img 
            {...responsiveImageProps(about.heroImage, {
              alt: "Office interior illustrating property consultation",
              width: 1600,
              height: 900,
              widths: [640, 960, 1280, 1600],
              sizes: "(max-width: 768px) 100vw, 1120px",
              loading: "eager",
              fetchPriority: "high",
              className: "h-full w-full object-cover transition-transform duration-1000 group-hover:scale-105",
            })}
          />
        </div>
      </section>

      {/* Vision */}
      <section className="py-24 px-6 max-w-7xl mx-auto grid md:grid-cols-2 gap-16">
        <div>
          <h2 className="text-sm uppercase tracking-[0.2em] text-blue-600 font-bold mb-4">{about.visionTitle}</h2>
          <p className="text-3xl font-medium leading-snug">{about.visionContent}</p>
        </div>
        <div className="flex flex-col justify-end text-slate-600 text-lg">
          <p>{about.mainDescription}</p>
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="py-24 bg-slate-50 px-6">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-4xl font-semibold mb-16 tracking-tight">Why Choose Akshar Estate The Property HUB</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {features.map((item, index) => (
              <div key={index} className="group p-8 bg-white rounded-xl shadow-sm border border-transparent hover:border-blue-100 hover:shadow-md transition-all duration-300">
                <div className="h-1 w-12 bg-blue-600 mb-6 group-hover:w-full transition-all duration-500"></div>
                <h3 className="text-xl font-bold mb-3">{item.title}</h3>
                <p className="text-slate-500 text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 px-6 max-w-7xl mx-auto grid gap-8 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-100 bg-white p-8 shadow-sm">
          <h2 className="text-sm uppercase tracking-[0.2em] text-blue-600 font-bold mb-4">{about.missionTitle}</h2>
          <p className="text-slate-600 text-lg leading-relaxed">{about.missionContent}</p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-white p-8 shadow-sm">
          <h2 className="text-sm uppercase tracking-[0.2em] text-blue-600 font-bold mb-4">{about.storyTitle}</h2>
          <p className="text-slate-600 text-lg leading-relaxed">{about.storyContent}</p>
        </div>
      </section>

      <CertificationsSection />

      <Footer />
    </div>
  );
};

export default AboutUs;
