import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Check, Copy, MapPin, MessageCircle, Phone, ChevronRight, Share2, X
} from 'lucide-react';

import Navbar from '../components/PricingNavbar';
import { formatINR } from '../utils/currency';
import { supportsRooms } from '../utils/propertyTypeRules';
import useAuth from '../contexts/useAuth';
import { PROPERTY_IMAGE_FALLBACK, propertyHeroImage, propertyImageAlt, responsiveImageProps } from '../utils/imageSeo';
import { trackPropertyEvent } from '../utils/analytics';
import { generateWhatsAppShareLink, prepareListingPhoto, propertyWhatsAppShareMessage } from '../utils/whatsapp';
import { priorityPropertySeo } from '../config/priorityPropertySeo';
import { getPropertyCityLocalityPage, slugifyLocation } from '../config/locationLandingPages';
import { SITE_ORIGIN } from '../config/businessInfo';

const actionButtonClass = "wf-btn w-full min-h-12 gap-2 rounded-xl px-3 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500 disabled:hover:transform-none";
const secondaryActionClass = "border border-slate-300 bg-white text-slate-800 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800";

function telHref(phoneNumber = "") {
  const normalized = String(phoneNumber || "").replace(/[^\d+]/g, "");
  return normalized ? `tel:${normalized}` : "";
}

function lifecycleLabel(property) {
  const status = String(property?.status || "").trim().toLowerCase();
  if (status === "active") return "Available";
  if (["sold", "rented", "reserved", "inactive", "draft", "deleted", "published", "available"].includes(status)) {
    return status.replace(/\b\w/g, (char) => char.toUpperCase());
  }
  return property?.propertyStatus || (status ? status.charAt(0).toUpperCase() + status.slice(1) : "Ready");
}

const PropertyDetails = ({ property, whatsappAvailable, onWhatsAppEnquiry }) => {
  const [selectedImage, setSelectedImage] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [preparedPhoto, setPreparedPhoto] = useState(null);
  const [shareError, setShareError] = useState("");
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const title = property?.title || "Property";
  const images = useMemo(() => Array.from(new Set([property?.image, ...(property?.gallery || []), ...(property?.images || [])].filter(Boolean))), [property]);
  const galleryImages = images.length ? images : [PROPERTY_IMAGE_FALLBACK];
  const activeImage = galleryImages[selectedImage] || galleryImages[0];
  const sharePhotoUrl = images.length ? activeImage : "";
  const supportsFileShare = typeof window !== "undefined" && Boolean(navigator.share && navigator.canShare);
  const photoMatches = preparedPhoto?.url === sharePhotoUrl && preparedPhoto?.title === title;
  const sharePhoto = photoMatches ? preparedPhoto.file : null;
  const preparingPhoto = supportsFileShare && Boolean(sharePhotoUrl) && !photoMatches;
  const canSharePhoto = Boolean(sharePhoto && navigator.canShare?.({ files: [sharePhoto] }));

  useEffect(() => {
    if (!shareOpen || !supportsFileShare || !sharePhotoUrl || photoMatches) return;
    const controller = new AbortController();
    const savePhoto = (file) => {
      if (!controller.signal.aborted) setPreparedPhoto({ url: sharePhotoUrl, title, file });
    };
    prepareListingPhoto([sharePhotoUrl, ...images], title, controller.signal).then(savePhoto);
    return () => controller.abort();
  }, [images, photoMatches, shareOpen, sharePhotoUrl, supportsFileShare, title]);

  const handleCall = () => {
    trackPropertyEvent("call_button_clicked", property);
    if (!isAuthenticated) {
      navigate("/register", {
        state: { redirectTo: `${location.pathname}${location.search}`, fromCall: true, property },
      });
      return;
    }
    const link = telHref(property?.broker?.phone);
    if (!link) return;
    trackPropertyEvent("supervisor_contacted", property, { formType: "call" });
    window.location.href = link;
  };

  const handleWhatsApp = () => {
    trackPropertyEvent("whatsapp_button_clicked", property);
    onWhatsAppEnquiry?.();
  };

  const shareUrl = `${SITE_ORIGIN}/property/${encodeURIComponent(property?.slug || property?._id || "")}`;
  const shareMessage = propertyWhatsAppShareMessage(property, { url: shareUrl });
  const whatsappShareLink = generateWhatsAppShareLink(shareMessage);

  const shareWithMedia = async (shareMethod) => {
    setShareError("");
    try {
      await navigator.share({ files: [sharePhoto], title, text: shareMessage });
      trackPropertyEvent("property_shared", property, { shareMethod });
      setShareOpen(false);
    } catch (error) {
      if (error?.name !== "AbortError") {
        if (import.meta.env.DEV) console.warn("Could not open the native photo share sheet", error);
        setShareError("Couldn’t open sharing with the photo. Try again.");
      }
    }
  };

  const handleNativeShare = async () => {
    if (canSharePhoto) return shareWithMedia("native-media");
    try {
      if (navigator.share) {
        await navigator.share({ title, text: shareMessage, url: shareUrl });
        trackPropertyEvent("property_shared", property, { shareMethod: "native" });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareMessage);
        trackPropertyEvent("property_shared", property, { shareMethod: "clipboard" });
        setShareCopied(true);
        window.setTimeout(() => setShareCopied(false), 1800);
      }
    } catch {
      // Visitor cancelled or the browser blocked sharing.
    }
  };

  const handleWhatsAppShare = () => {
    if (canSharePhoto) return shareWithMedia("whatsapp-media");
    window.open(whatsappShareLink, "_blank", "noopener,noreferrer");
    trackPropertyEvent("property_shared", property, { shareMethod: "whatsapp" });
    setShareOpen(false);
  };

  const copyShareMessage = async () => {
    if (!navigator.clipboard) return;
    await navigator.clipboard.writeText(shareMessage);
    trackPropertyEvent("property_shared", property, { shareMethod: "clipboard" });
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 1800);
  };

  const propertyLocation = /^https?:\/\//i.test(String(property?.location || "")) ? property?.city || "Gujarat" : property?.location || property?.city || "";
  const cityLocalityPage = getPropertyCityLocalityPage(property?.city);
  const price = property?.priceAmount || property?.price ? formatINR(property.priceAmount || property.price) : "Price on request";
  const measurement = property?.measurement;
  const unit = measurement?.unit;
  const area = property?.area || (measurement?.value ? `${measurement.value} ${unit || "sqft"}` : property?.sqft ? `${property.sqft} sq.ft` : "");
  const propertyType = supportsRooms(property) && property?.beds ? `${property.beds} BHK` : property?.type || property?.category || "Property";
  const headingPlace = propertyLocation && property?.city && propertyLocation.toLowerCase() !== property.city.toLowerCase()
    ? `${propertyLocation}, ${property.city}` : propertyLocation || property?.city || "Gujarat";
  const headingType = property?.bhk && /flat|apartment/i.test(property?.type || "") ? `${property.bhk} BHK ${property.type}` : property?.type || "Property";
  const headingAction = /rent|lease/i.test(String(property?.listingType || property?.dealType || "")) ? "rent" : "sale";
  const heading = priorityPropertySeo(property)?.heading || `${headingType} for ${headingAction} in ${headingPlace}`;
  const propertyStatus = lifecycleLabel(property);
  const lifecycleStatus = String(property?.status || "").trim().toLowerCase();
  const investmentMetric = property?.roi || (property?.isPreLeased ? "Pre-Leased" : property?.propertyCode);
  const callAvailable = Boolean(telHref(property?.broker?.phone));

  return (
    <div className="min-h-screen bg-white font-sans text-slate-900">
      <Navbar />

      <main className="wf-container py-6">
        <div className="mb-6 flex flex-col items-start justify-between gap-5 lg:flex-row lg:gap-8">
          <div className="min-w-0">
            <nav className="flex items-center space-x-2 text-xs text-gray-500 mb-2">
              <span>Home</span> <ChevronRight size={12} />
              <span>Properties</span> <ChevronRight size={12} />
              <span className="text-gray-600">{title}</span>
            </nav>
            <h1 className="text-3xl font-extrabold text-slate-950 sm:text-4xl">{heading}</h1>
            <p className="mt-1 text-sm font-semibold text-blue-600">Akshar Estate The Property HUB listing</p>
            <div className="mt-2 flex items-center text-sm text-slate-500">
              <MapPin size={14} className="mr-1" />
              {cityLocalityPage && slugifyLocation(propertyLocation) === cityLocalityPage.slug ? (
                <a className="underline underline-offset-2" href={cityLocalityPage.path}>{propertyLocation}</a>
              ) : propertyLocation}
            </div>
          </div>

          <div className="w-full lg:w-auto lg:shrink-0 lg:text-right">
            <p className="text-2xl font-extrabold text-emerald-700">{price}</p>
            <div className="relative mt-3 grid w-full grid-cols-2 gap-2 sm:w-96 sm:grid-cols-[1.55fr_1fr_1fr]">
              <button
                type="button"
                onClick={handleWhatsApp}
                disabled={!whatsappAvailable}
                title={whatsappAvailable ? "Ask on WhatsApp" : "WhatsApp number is not available for this property"}
                className={`${actionButtonClass} col-span-2 bg-emerald-700 text-white hover:bg-emerald-800 sm:col-span-1`}
              >
                <MessageCircle size={18} className="shrink-0" aria-hidden="true" /> Ask on WhatsApp
              </button>
              <button
                type="button"
                onClick={() => {
                  setShareError("");
                  if (!shareOpen && !preparedPhoto?.file) setPreparedPhoto(null);
                  setShareOpen((current) => !current);
                }}
                className={`${actionButtonClass} ${secondaryActionClass}`}
                aria-expanded={shareOpen}
                aria-haspopup="dialog"
              >
                <Share2 size={18} className="shrink-0" aria-hidden="true" /> Share
              </button>
              {shareOpen && (
                <div role="dialog" aria-label="Share Property" className="absolute right-0 top-full z-50 mt-3 w-full max-w-[22rem] rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-2xl">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-black text-slate-950">Share Property</p>
                      <p className="mt-1 text-xs font-semibold leading-5 text-slate-500">
                        {preparingPhoto ? "Getting the selected property photo ready." : canSharePhoto ? "Choose WhatsApp, then My Status to share the photo and caption." : "Text sharing is available here."}
                      </p>
                    </div>
                    <button type="button" onClick={() => setShareOpen(false)} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close share options">
                      <X size={16} />
                    </button>
                  </div>
                  <div className="mt-4 grid gap-2">
                    <button type="button" onClick={handleWhatsAppShare} disabled={preparingPhoto} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:opacity-60">
                      <MessageCircle size={17} /> {preparingPhoto ? "Preparing photo…" : canSharePhoto ? "Share on WhatsApp" : "Share text on WhatsApp"}
                    </button>
                    <button type="button" onClick={handleNativeShare} disabled={preparingPhoto} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60">
                      <Share2 size={17} /> Native Share
                    </button>
                    <button type="button" onClick={copyShareMessage} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
                      {shareCopied ? <Check size={17} /> : <Copy size={17} />}
                      {shareCopied ? "Copied" : "Copy Details"}
                    </button>
                  </div>
                  {shareError && <p role="alert" className="mt-3 text-sm text-red-700">{shareError}</p>}
                </div>
              )}
              <button
                type="button"
                onClick={handleCall}
                disabled={!callAvailable}
                title={callAvailable ? "Call assigned supervisor" : "Calling number is not available for this property"}
                className={`${actionButtonClass} ${secondaryActionClass}`}
              >
                <Phone size={18} className="shrink-0" aria-hidden="true" /> Call Now
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-4 mb-10">
          <div className="relative h-[320px] w-full overflow-hidden rounded-2xl shadow-sm sm:h-[500px]">
            <img
              {...responsiveImageProps(activeImage, {
                alt: propertyImageAlt(property, selectedImage),
                ...propertyHeroImage,
                loading: selectedImage === 0 ? "eager" : "lazy",
                fetchPriority: selectedImage === 0 ? "high" : "auto",
                className: "h-full w-full object-cover",
              })}
            />

          </div>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6 sm:gap-4">
            {galleryImages.slice(0, 6).map((img, idx) => (
              <button type="button" aria-label={`Show photo ${idx + 1}`} aria-pressed={selectedImage === idx}
                key={idx} 
                onClick={() => {
                  setSelectedImage(idx);
                  trackPropertyEvent("property_image_opened", property, { imageIndex: idx });
                }}
                className={`h-20 cursor-pointer overflow-hidden rounded-xl border-2 transition-all sm:h-24 ${selectedImage === idx ? 'scale-95 border-blue-500' : 'border-transparent'}`}
              >
                <img
                  {...responsiveImageProps(img, {
                    alt: propertyImageAlt(property, idx),
                    width: 240,
                    height: 160,
                    widths: [160, 240, 320],
                    sizes: "(min-width: 82rem) calc(12.5rem - 4px), (min-width: 40rem) calc((100vw - 7rem) / 6 - 4px), calc((100vw - 3.5rem) / 3 - 4px)",
                    className: "h-full w-full object-cover",
                  })}
                />
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-12">
            {["sold", "rented"].includes(lifecycleStatus) && (
              <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm font-semibold leading-6 text-rose-700">
                This property is {propertyStatus}. The previous listing details are retained for reference. Contact Akshar Estate for similar available properties in this area.
              </div>
            )}
            {lifecycleStatus === "inactive" && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold leading-6 text-slate-600">
                This property is currently inactive and is not shown in public listing results while availability is reviewed.
              </div>
            )}
            <div className="grid grid-cols-2 gap-y-6 border-y border-gray-100 py-8 text-center sm:grid-cols-4">
              <div className="sm:border-r">
                <p className="text-lg font-bold">{propertyType}</p>
                <p className="text-gray-500 text-sm">Type</p>
              </div>
              <div className="sm:border-r">
                <p className="text-lg font-bold">{propertyStatus}</p>
                <p className="text-gray-500 text-sm">Status</p>
              </div>
              <div className="sm:border-r">
                <p className="text-lg font-bold">{investmentMetric}</p>
                <p className="text-gray-500 text-sm">{property?.roi ? "ROI" : property?.isPreLeased ? "Listing" : "Property code"}</p>
              </div>
              <div>
                <p className="text-lg font-bold">{area}</p>
                <p className="text-gray-500 text-sm">Area</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default PropertyDetails;
