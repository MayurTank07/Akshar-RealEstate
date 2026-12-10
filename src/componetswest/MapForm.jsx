import { useState } from 'react';
import { Play, MapPin } from 'lucide-react';
import Enquiry from '../pages/Enquiry';
import { publicGoogleMapsEmbedUrl, publicMapLabel } from '../utils/googleMaps';
import { PROPERTY_IMAGE_FALLBACK, propertyImageAlt, responsiveImageProps } from '../utils/imageSeo';
import { trackPropertyEvent } from '../utils/analytics';
import { formatINR } from '../utils/currency';

function telHref(phoneNumber = "") {
  const normalized = String(phoneNumber || "").replace(/[^\d+]/g, "");
  return normalized ? `tel:${normalized}` : "";
}

function youtubeVideoId(url = "") {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return parsed.pathname.split("/").filter(Boolean)[0] || "";
    if (host === "youtube.com" || host === "m.youtube.com") {
      if (parsed.pathname.startsWith("/shorts/") || parsed.pathname.startsWith("/embed/")) return parsed.pathname.split("/").filter(Boolean)[1] || "";
      return parsed.searchParams.get("v") || "";
    }
  } catch {
    return "";
  }
  return "";
}

function youtubeEmbedUrl(url = "") {
  const id = youtubeVideoId(url);
  return id ? `https://www.youtube.com/embed/${id}` : "";
}

function isUploadedVideoUrl(url = "") {
  const value = String(url || "").trim();
  if (!value) return false;
  if (youtubeVideoId(value)) return false;
  try {
    const parsed = new URL(value);
    return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(parsed.pathname) || parsed.pathname.startsWith("/uploads/videos/");
  } catch {
    return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(value) || value.startsWith("/uploads/videos/");
  }
}

export default function PropertyInformation({ property }) {
  const [videoOpen, setVideoOpen] = useState(false);
  const broker = property?.broker || {};
  const contactName = broker.name || "Contact our property expert";
  const contactPhone = broker.phone || "";
  const contactPhoneHref = telHref(contactPhone);
  const companyName = broker.companyName || "";
  const initials = contactName.split(" ").map((item) => item[0]).join("").slice(0, 2).toUpperCase() || "AE";
  const videoThumb = property?.image || property?.gallery?.[0] || PROPERTY_IMAGE_FALLBACK;
  const mapEmbedUrl = publicGoogleMapsEmbedUrl(property);
  const mapLabel = publicMapLabel(property);
  const [mapRequested, setMapRequested] = useState(false);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const videoUrl = String(property?.videoUrl || "").trim();
  const youtubeUrl = youtubeEmbedUrl(videoUrl);
  const uploadedVideo = isUploadedVideoUrl(videoUrl);
  const hasPlayableVideo = Boolean(youtubeUrl || uploadedVideo);
  const savedDescription = String(property?.description || "").trim();
  const description = savedDescription && !/thoughtfully presented|https?:\/\/|verified Ahmedabad market guidance/i.test(savedDescription)
    ? savedDescription
    : `${property?.bhk ? `${property.bhk} BHK ` : ""}${property?.type || "Property"} in ${/^https?:\/\//i.test(String(property?.location || "")) ? property?.city || "Gujarat" : [property?.location, property?.city].filter((value, index, parts) => value && parts.indexOf(value) === index).join(", ") || "Gujarat"}${property?.area ? ` with ${property.area} listed area` : ""}${Number(property?.priceAmount || property?.price || 0) ? `, asking ${formatINR(property.priceAmount || property.price)}` : ""}. Confirm availability, documents and site details before arranging a visit.`;
  return (
    <div className="max-w-7xl mx-auto px-6 py-10 font-sans antialiased">
      <div className="flex flex-col lg:flex-row gap-10">
        
        {/* Left Column: Content */}
        <div className="flex-1 space-y-10">
          {/* Description */}
          <section>
            <h2 className="text-xl font-bold text-gray-900 mb-3">Description</h2>
            <p className="whitespace-pre-line text-gray-500 text-[14px] leading-relaxed">
              {description}
            </p>
          </section>

          {hasPlayableVideo && (
            <section>
              <h2 className="text-xl font-bold text-gray-900 mb-4">Video Tour</h2>
              {videoOpen ? (
                <div className="akshar-video-player overflow-hidden rounded-2xl bg-black shadow-lg">
                  {youtubeUrl ? (
                    <iframe
                      title={`${property?.title || "Property"} video tour`}
                      src={`${youtubeUrl}?autoplay=1&rel=0`}
                      className="aspect-video w-full border-0 bg-black"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  ) : (
                    <video
                      src={videoUrl}
                      controls
                      autoPlay
                      playsInline
                      preload="metadata"
                      className="aspect-video w-full bg-black object-contain"
                    />
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setVideoOpen(true)}
                  className="relative block w-full overflow-hidden rounded-2xl text-left shadow-lg group"
                  aria-label={`Play ${property?.title || "property"} video tour`}
                >
                  <img
                    {...responsiveImageProps(videoThumb, {
                      alt: propertyImageAlt(property, 0).replace(/^Exterior view/, "Video tour preview"),
                      width: 1200,
                      height: 700,
                      widths: [480, 768, 1024, 1200],
                      sizes: "(max-width: 1024px) 100vw, 720px",
                      className: "h-[350px] w-full object-cover",
                    })}
                  />
                  <div className="absolute inset-0 bg-black/20 flex items-center justify-center transition-bg group-hover:bg-black/30">
                    <div className="w-16 h-12 bg-red-600 rounded-xl flex items-center justify-center shadow-xl">
                      <Play className="w-6 h-6 text-white fill-current" />
                    </div>
                    <div className="absolute top-8 w-full px-4 text-center">
                       <h3 className="text-white text-3xl font-black uppercase tracking-normal drop-shadow-lg sm:text-4xl">
                        {property?.title || "Property Tour"}
                       </h3>
                    </div>
                  </div>
                </button>
              )}
            </section>
          )}

          {/* Map View */}
          <section>
            <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-xl font-bold text-gray-900">Map View</h2>
              <p className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                <span className="truncate">{mapLabel}</span>
              </p>
            </div>
            <div className="relative rounded-2xl overflow-hidden shadow-lg min-h-24">
              {mapEmbedUrl && !mapRequested ? (
                <button type="button" className="wf-btn wf-btn-secondary m-4" onClick={() => {
                  setMapRequested(true);
                  trackPropertyEvent("map_opened", property, { mapProvider: "google-maps-embed" });
                }}>Show interactive map</button>
              ) : mapEmbedUrl && !mapFailed ? (
                <>
                  {!mapLoaded && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-100">
                      <div className="text-center">
                        <span className="mx-auto block h-8 w-8 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
                        <p className="mt-3 text-sm font-bold text-slate-700">Loading map...</p>
                      </div>
                    </div>
                  )}
                  <iframe
                    title={`${property?.title || "Property"} area map`}
                    src={mapEmbedUrl}
                    className="h-[400px] w-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                    onLoad={() => {
                      setMapLoaded(true);
                    }}
                    onError={() => {
                      setMapFailed(true);
                      setMapLoaded(false);
                    }}
                  />
                </>
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-slate-100 p-6 text-center">
                  <div>
                    <MapPin className="mx-auto h-8 w-8 text-blue-600" />
                    <p className="mt-3 text-sm font-bold text-slate-700">{mapFailed ? "Map could not be loaded right now." : "Map location is not available yet."}</p>
                    <p className="mt-1 text-xs font-semibold text-slate-500">{mapLabel}</p>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Sidebar Form */}
        <div className="w-full lg:w-[400px]">
          <div className="sticky top-10 bg-white rounded-2xl border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6">
            
            {/* Agent Profile */}
            <div className="flex items-center gap-3 mb-8">
              <div className="w-12 h-12 overflow-hidden bg-gray-50 border border-gray-100 rounded-lg flex items-center justify-center font-bold text-gray-700 text-lg">
                {broker.avatar ? (
                  <img
                    {...responsiveImageProps(broker.avatar, {
                      alt: contactName,
                      width: 96,
                      height: 96,
                      widths: [64, 96, 128],
                      sizes: "48px",
                      className: "h-full w-full object-cover",
                    })}
                  />
                ) : initials}
              </div>
              <div>
                <p className="font-bold text-gray-900 leading-none mb-1">{contactName}</p>
                {companyName && <p className="text-xs text-gray-600">{companyName}</p>}
                {contactPhoneHref ? (
                  <a href={contactPhoneHref} onClick={() => { trackPropertyEvent("call_button_clicked", property); trackPropertyEvent("supervisor_contacted", property, { formType: "agent-phone-link" }); }} className="mt-1 inline-flex text-xs font-semibold text-blue-600 hover:text-blue-700">
                    {contactPhone}
                  </a>
                ) : (
                  <p className="text-blue-600 text-xs font-semibold mt-1">Calling number available after assignment</p>
                )}
              </div>
            </div>

            <Enquiry property={property} />
          </div>
        </div>

      </div>
    </div>
  );
}
