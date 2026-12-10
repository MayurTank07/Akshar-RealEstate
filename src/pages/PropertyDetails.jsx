import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, Link, useNavigate, useParams } from "react-router-dom";
import Hero from "../componetswest/Hero";
import Amenities from "../componetswest/Amenities";
import MapForm from "../componetswest/MapForm";
import Footer from "../components/Footer";
import PriorityPropertyDetails from "../components/PriorityPropertyDetails";
import { publicApi } from "../services/api";
import { visitLink } from "../utils/saleInventory";
import { sanitizePublicProperty } from "../utils/propertyData";
import { syncPropertySeo } from "../utils/propertySeo";
import { trackPropertyEvent } from "../utils/analytics";

export default function PropertyDetails({ initialListing, initialFacts }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { id } = useParams();
  const serverProperty = useMemo(() => {
    if (initialListing) return initialListing;
    try {
      const data = JSON.parse(document.getElementById("initial-property")?.textContent || "null");
      return data?.slug === id ? sanitizePublicProperty(data) : null;
    } catch { return null; }
  }, [id, initialListing]);
  const [facts, setFacts] = useState(() => initialFacts ?? document.getElementById("initial-property-facts")?.innerHTML);
  useEffect(() => {
    const timer = window.setTimeout(() => setFacts(undefined), 0);
    return () => window.clearTimeout(timer);
  }, []);
  const autoWhatsAppHandled = useRef(false);
  const pageViewTracked = useRef("");
  const initialProperty = useMemo(
    () => sanitizePublicProperty(location.state?.property),
    [location.state?.property]
  );
  const remoteId = /^[a-f\d]{24}$/i.test(id || "")
    ? id
    : (/^[a-f\d]{24}$/i.test(initialProperty?._id || "") ? initialProperty._id : null);
  const remoteSlug = id && !remoteId ? id : null;
  const [property, setProperty] = useState(serverProperty || initialProperty);
  const [loading, setLoading] = useState(!serverProperty && Boolean(remoteId || remoteSlug));
  const [unavailable, setUnavailable] = useState(false);
  const [removed, setRemoved] = useState(false);
  useEffect(() => {
    if (serverProperty) return;
    if (!remoteId && !remoteSlug) return;
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setRemoved(false);
      setUnavailable(false);
    }, 0);
    const loader = remoteId ? publicApi.property(remoteId) : publicApi.propertyBySlug(remoteSlug);
    loader
      .then((response) => {
        if (!active) return;
        if (!response?.data?.slug) throw new Error("Incomplete property response");
        const nextProperty = sanitizePublicProperty(response.data);
        setRemoved(false);
        setProperty(nextProperty);
        if (nextProperty?.slug && (remoteId || (remoteSlug && nextProperty.slug !== remoteSlug))) {
          navigate(`/property/${nextProperty.slug}${location.search}`, { replace: true, state: { property: nextProperty } });
        }
      })
      .catch((error) => {
        if (!active) return;
        if (error.status === 410) {
          setRemoved(true);
          setProperty(null);
          return;
        }
        setProperty(null);
        setUnavailable(error.status !== 404);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [navigate, remoteId, remoteSlug, serverProperty, location.search]);

  useEffect(() => syncPropertySeo(property), [property]);
  useEffect(() => {
    const key = property?.slug || property?._id || "";
    if (!key || pageViewTracked.current === key) return;
    pageViewTracked.current = key;
    trackPropertyEvent("property_page_view", property);
  }, [property]);

  const whatsappAvailable = Boolean(property?.slug);
  const requestWhatsAppEnquiry = () => {
    if (property) window.open(visitLink(property), "_blank", "noopener,noreferrer");
  };
  useEffect(() => {
    if (!property || autoWhatsAppHandled.current || !location.state?.triggerWhatsApp) return;
    autoWhatsAppHandled.current = true;
    window.setTimeout(requestWhatsAppEnquiry, 300);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [property, location.state?.triggerWhatsApp]);
  
  // Handle property not found
  if (loading) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center text-slate-500 font-bold">Loading property...</div>;
  }

  if (removed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="text-center">
          <h1 className="mb-4 text-4xl font-bold text-gray-900">Property Removed</h1>
          <p className="mb-8 text-gray-600">This property has been deleted or permanently removed from public inventory.</p>
          <Link
            to="/properties"
            className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white transition hover:bg-blue-700"
          >
            Browse Available Properties
          </Link>
        </div>
      </div>
    );
  }

  if (unavailable) {
    return <main className="mx-auto max-w-xl p-8"><h1>Property details temporarily unavailable</h1><p>Please try again shortly.</p><button className="mt-4 underline" onClick={() => window.location.reload()}>Retry</button></main>;
  }

  if (!property) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">Property Not Found</h1>
          <p className="text-gray-600 mb-8">The property you're looking for doesn't exist.</p>
          <Link 
            to="/properties"
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition"
          >
            Back to Properties
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div data-property-visit={visitLink(property)} className="min-h-screen bg-gray-50">
      {/* Hero Section from componetswest */}
      <Hero property={property} whatsappAvailable={whatsappAvailable} onWhatsAppEnquiry={requestWhatsAppEnquiry} />

      {facts ? <div id="initial-property-facts" dangerouslySetInnerHTML={{ __html: facts }} /> : <>
      {/* Map Form Section from componetswest */}
      <MapForm key={property.slug} property={property} />

      {/* Amenities Section from componetswest */}
      <Amenities property={property} whatsappAvailable={whatsappAvailable} onWhatsAppEnquiry={requestWhatsAppEnquiry} />

      <PriorityPropertyDetails property={property} />

      {/* Back Button */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          to="/properties"
          className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium transition"
        >
          ← Back to Properties
        </Link>
      </div>

      {/* Footer */}
      <Footer />
      </>}
    </div>
  );
}
