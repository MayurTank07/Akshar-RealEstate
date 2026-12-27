import { trackPropertyEvent } from "../utils/analytics";
import { Link } from "react-router-dom";
import { Bath, Bed, Heart, MapPin, Maximize } from "lucide-react";
import { propertyKind } from "../utils/propertyTypeRules";
import { formatINR } from "../utils/currency";
import { THUMBNAIL_IMAGE_FALLBACK, propertyImageAlt, propertyImageUrl, responsiveImageProps } from "../utils/imageSeo";
import { shortlistLocality, shortlistTitle, visitLink } from "../utils/saleInventory";

export default function ListingCard({ property: item, saved, onSave, desktop, className = "" }) {
  const isLand = propertyKind({ ...item, type: item.type || item.propertyType }) === "land";
  const measuredArea = item.measurement?.value && item.measurement?.unit
    ? `${item.measurement.value} ${item.measurement.unit}` : "";
  const area = (isLand && (item.landArea || item.plotSize)) || item.area || measuredArea || (item.sqft ? `${item.sqft} sq.ft` : "");
  const hasBeds = !isLand && Number(item.beds) > 0;
  const hasBaths = !isLand && Number(item.baths) > 0;
  const badgeLabel = item.isNewProject ? "New Project" : item.badge && !/^standard$/i.test(item.badge) ? item.badge : "";
  const badgeColor = item.badgeColor || "bg-blue-600";
  const key = item.slug || item._id || item.id;
  const href = key ? `/property/${encodeURIComponent(key)}` : "/properties";
  return (
    <article
      className={`relative overflow-hidden ${className} rounded-[20px] border border-gray-100 bg-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 xl:flex xl:h-full xl:flex-col`}
    >
      <div className="relative h-44 shrink-0">
        <img
          {...responsiveImageProps(propertyImageUrl(item, 0, THUMBNAIL_IMAGE_FALLBACK), {
            alt: propertyImageAlt(item, 0),
            width: 720,
            height: 520,
            widths: [360, 520, 720],
            sizes: desktop ? "(min-width: 1536px) 320px, 50vw" : "(max-width: 768px) 100vw, 33vw",
            className: "h-full w-full object-cover",
          })}
        />
        {badgeLabel && <div className={`absolute left-3 top-3 ${badgeColor} rounded-md px-2 py-0.5 text-[9px] font-bold uppercase tracking-tight text-white`}>{badgeLabel}</div>}
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onSave(event);
          }}
          className={`absolute right-3 top-3 z-20 rounded-full bg-white p-3 shadow-sm transition hover:scale-105 ${saved ? "text-rose-500" : "text-gray-500 hover:text-rose-500"}`}
          aria-label={saved ? "Remove from saved" : "Save property"}
        >
          <Heart className="h-4 w-4" fill={saved ? "currentColor" : "none"} />
        </button>
      </div>
      <div className="p-5 xl:flex xl:flex-1 xl:flex-col">
        <h3 className="mb-0.5 text-md font-bold text-gray-900 xl:line-clamp-2">{shortlistTitle(item)}</h3>
        <div className="mb-4 flex items-center text-[11px] text-gray-600"><MapPin className="mr-1 h-3 w-3" /> {shortlistLocality(item)}{item.availability && ` · ${item.availability}`}</div>
        {(area || hasBeds || hasBaths) && <div className="mb-4 flex justify-start gap-5 text-[11px] text-gray-500">
          {hasBeds && <div className="flex items-center gap-1"><Bed className="h-3.5 w-3.5" /> {item.beds}</div>}
          {hasBaths && <div className="flex items-center gap-1"><Bath className="h-3.5 w-3.5" /> {item.baths}</div>}
          {area && <div className="flex min-w-0 items-center gap-1"><Maximize className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{area}</span></div>}
        </div>}
        <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2 xl:mt-auto">
          <div>

            <div className="text-lg font-extrabold text-blue-600">{formatINR(item.priceAmount || item.price)} {/per/i.test(item.priceUnit || "") && item.priceUnit}</div>
          </div>
          <Link className="relative z-10 text-sm font-medium text-blue-700 hover:underline" onClick={() => trackPropertyEvent("whatsapp_button_clicked", item, { formType: "listing-card" })} to={visitLink(item)}>Ask on WhatsApp</Link>
          <Link to={href} state={{ property: item }} aria-label={`View details for ${shortlistTitle(item)}`}
            className="text-sm font-bold text-blue-600 after:absolute after:inset-0 hover:underline">
            Details →
          </Link>
        </div>
      </div>
    </article>
  );
}
