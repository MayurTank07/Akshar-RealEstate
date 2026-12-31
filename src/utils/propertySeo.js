import { formatMetaDescription } from "./metaDescription.js";
import { buildPropertyJsonLd, schemaScriptContent } from "./structuredData";
import { priorityPropertySeo } from "../config/priorityPropertySeo";


function compact(value, limit) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, limit);
}

function isUrlLike(value) {
  return /^https?:\/\//i.test(String(value || "")) || /maps\.app\.goo\.gl|goo\.gl\/maps|google\.com\/maps/i.test(String(value || ""));
}

function cleanPropertyText(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function escapeRegExp(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function propertyLocation(property) {
  const location = isUrlLike(property.location) ? "" : cleanPropertyText(property.location || property.map?.area || "");
  const city = isUrlLike(property.city || property.map?.city) ? "" : cleanPropertyText(property.city || property.map?.city || "Ahmedabad");
  if (location && city && !new RegExp(`\\b${escapeRegExp(city)}\\b`, "i").test(location)) return `${location}, ${city}`;
  return location || city || "Ahmedabad";
}

function propertyType(property) {
  return cleanPropertyText(property.type || property.propertyType || "Property")
    .replace(/\b(for\s+sale|for\s+rent|sale|rent|lease)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim() || "Property";
}

function priceLabel(property) {
  const amount = Number(property.priceAmount || property.price || 0);
  if (amount > 0) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  }
  return cleanPropertyText(property.price || "");
}

function primaryAreaLabel(property) {
  if (property.area) return property.area;
  if (property.plotArea) return `${property.plotArea} sq.ft plot area`;
  if (property.landArea) return property.landArea;
  if (property.carpetArea) return `${property.carpetArea} sq.ft carpet area`;
  if (property.builtUpArea) return `${property.builtUpArea} sq.ft built-up area`;
  if (property.sqft) return `${property.sqft} sq.ft`;
  if (property.measurement?.value) return `${property.measurement.value} ${property.measurement.unit || "sq.ft"}`;
  return "";
}

function generatedMetaDescription(property, { title, type, location }) {
  const price = priceLabel(property);
  const area = primaryAreaLabel(property);
  const facts = [area, price && `priced at ${price}`].filter(Boolean).join(", ");
  return formatMetaDescription(
    `${title || type} in ${location}${facts ? ` with ${facts}` : ""}. See photos and arrange a visit.`,
    `${title || type} in ${location}. See property details and photos.`
  );
}

function storedSeoTitle(property) {
  const prioritySeo = priorityPropertySeo(property);
  if (prioritySeo?.title) return prioritySeo.title;
  const title = cleanPropertyText(property.seoTitle || property.seo?.metaTitle || "");
  if (!title) return "";
  if (isUrlLike(title) || /\b(sale|rent)\s+for\s+(sale|rent)\b/i.test(title)) return "";
  return title;
}

function storedMetaDescription(property) {
  const prioritySeo = priorityPropertySeo(property);
  if (prioritySeo?.description) return prioritySeo.description;
  const description = cleanPropertyText(property.metaDescription || property.seo?.metaDescription || "");
  if (!description) return "";
  if (/view price,\s*(carpet area,\s*)?(amenities,\s*)?photos,\s*location and contact details/i.test(description)) return "";
  return description;
}

export function buildPropertySeo(property) {
  const type = propertyType(property);
  const location = propertyLocation(property);
  const action = /rent|lease/i.test(String(property.listingType || property.dealType || "")) ? "Rent" : "Sale";
  const canonical = property.canonicalUrl || `${window.location.origin}/property/${property.slug || property._id || property.id || ""}`;
  const metaTitle = compact(storedSeoTitle(property) || `${property.bhk ? `${property.bhk} BHK ` : ""}${type} for ${action} in ${location} | Akshar Estate`, 68);
  const metaDescription = formatMetaDescription(
    storedMetaDescription(property),
    generatedMetaDescription(property, { title: `${type} for ${action.toLowerCase()}`, type, location })
  );
  return { title: metaTitle, description: metaDescription, canonical };
}

function metaTag(attributes) {
  const selector = attributes.name ? `meta[name="${attributes.name}"]` : `meta[property="${attributes.property}"]`;
  const element = document.querySelector(selector) || document.createElement("meta");
  if (element.isConnected && element.dataset.aksharPropertySeoOriginal === undefined) {
    element.dataset.aksharPropertySeoOriginal = element.getAttribute("content") || "";
  }
  Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
  element.dataset.aksharPropertySeo = "true";
  if (!element.isConnected) document.head.appendChild(element);
}

function schemaTag(id, schema) {
  const element = document.getElementById(id) || document.createElement("script");
  element.id = id;
  element.type = "application/ld+json";
  element.textContent = schemaScriptContent(schema);
  element.dataset.aksharPropertySeo = "true";
  if (!element.isConnected) document.head.appendChild(element);
}

function clearPropertySeo() {
  document.querySelectorAll("[data-akshar-property-seo='true']").forEach((element) => {
    if (element.dataset.aksharPropertySeoOriginal !== undefined) {
      element.setAttribute(element.tagName === "LINK" ? "href" : "content", element.dataset.aksharPropertySeoOriginal);
      delete element.dataset.aksharPropertySeo;
      delete element.dataset.aksharPropertySeoOriginal;
    } else {
      element.remove();
    }
  });
}

export function syncPropertySeo(property) {
  if (!property) return undefined;
  const previousTitle = document.title;
  clearPropertySeo();
  const seo = buildPropertySeo(property);
  document.title = seo.title;
  metaTag({ name: "description", content: seo.description });
  metaTag({ name: "robots", content: property.isIndexable === false || /draft|inactive|deleted|pending/i.test(String(property.status || "")) ? "noindex,follow" : "index,follow,max-image-preview:large" });
  metaTag({ property: "og:title", content: seo.title });
  metaTag({ property: "og:description", content: seo.description });
  metaTag({ property: "og:type", content: "product" });
  metaTag({ property: "og:url", content: seo.canonical });
  if (property.image || property.gallery?.[0]) metaTag({ property: "og:image", content: property.image || property.gallery[0] });
  metaTag({ name: "twitter:card", content: "summary_large_image" });
  metaTag({ name: "twitter:title", content: seo.title });
  metaTag({ name: "twitter:description", content: seo.description });

  const canonical = document.querySelector('link[rel="canonical"]') || document.createElement("link");
  if (canonical.isConnected && canonical.dataset.aksharPropertySeoOriginal === undefined) {
    canonical.dataset.aksharPropertySeoOriginal = canonical.getAttribute("href") || "";
  }
  canonical.rel = "canonical";
  canonical.href = seo.canonical;
  canonical.dataset.aksharPropertySeo = "true";
  document.head.appendChild(canonical);

  schemaTag("akshar-schema-property-page", buildPropertyJsonLd(property, {
    url: seo.canonical,
    breadcrumbs: [
      { label: "Home", href: "/" },
      { label: "Properties", href: "/properties" },
      property.city && { label: property.city, href: "/properties" },
      property.location && { label: property.location, href: "/properties" },
      { label: property.title || "Property", href: seo.canonical },
    ].filter(Boolean),
  }));

  return () => {
    clearPropertySeo();
    if (document.title === seo.title) document.title = previousTitle;
  };
}
