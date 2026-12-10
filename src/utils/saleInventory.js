import { reconcilePublicLandType } from "./propertyData.js";
import { generateWhatsAppLink, propertyWhatsAppNumber } from "./whatsapp.js";
import { slugifyLocation } from "../config/locationLandingPages.js";

const INDEXABLE_PROPERTY_STATUSES = ["active", "published", "available", "reserved"];

function propertyLocationText(property = {}) {
  return [property.locationMaster?.name || property.location, property.city].filter(Boolean).join(" ");
}

function slugContainsLocation(haystackSlug = "", needleSlug = "") {
  if (!haystackSlug || !needleSlug) return false;
  return haystackSlug === needleSlug ||
    haystackSlug.startsWith(`${needleSlug}-`) ||
    haystackSlug.endsWith(`-${needleSlug}`) ||
    haystackSlug.includes(`-${needleSlug}-`);
}

function pageLocationSlugs(page, fallbackSlug = "") {
  return [fallbackSlug, ...(page.matchSlugs || [])].filter(Boolean);
}

export function propertyMatchesPage(property, page) {
  const locationSlug = slugifyLocation(property.locationMaster?.name || property.location || property.map?.area || "");
  const citySlug = slugifyLocation(property.city || property.map?.city || "");
  if (page.kind === "bhk") return pageLocationSlugs(page, page.localitySlug).some((slug) => slugContainsLocation(locationSlug, slug)) && propertyBhk(property) === Number(page.bhk);
  if (page.kind === "property-type") {
    const placeMatches = page.cityWide
      ? citySlug === slugifyLocation(page.city)
      : pageLocationSlugs(page, page.locationSlug).some((slug) => slugContainsLocation(locationSlug, slug));
    return placeMatches && typeMatchesIntent(property, page) && (!page.bhk || propertyBhk(property) === page.bhk);
  }
  if (page.kind === "locality") return pageLocationSlugs(page, page.slug).some((slug) => slugContainsLocation(locationSlug, slug));
  if (page.locations?.length) {
    const allowed = page.locations.map(slugifyLocation);
    return allowed.some((slug) => slugContainsLocation(locationSlug, slug) || citySlug === slug);
  }
  return citySlug === slugifyLocation(page.city || page.name) || propertyLocationText(property).toLowerCase().includes(page.name.toLowerCase());
}

export function propertyBhk(property = {}) {
  return Number(property.bhk || property.beds || 0);
}

export function propertyType(property = {}) {
  return property.type || property.propertyType || "Property";
}

function typeMatchesIntent(property = {}, page = {}) {
  const haystack = [
    property.type,
    property.propertyType,
  ].join(" ").toLowerCase();
  if (page.prefix === "plots-for-sale" && /agricult|farm/i.test(`${property.category || ""} ${property.title || ""}`)) return false;
  return (page.typeMatchers || []).some((matcher) => haystack.includes(String(matcher).toLowerCase()));
}

export function isIndexableProperty(property = {}) {
  return Boolean(
    property.slug &&
    INDEXABLE_PROPERTY_STATUSES.includes(String(property.status || "").toLowerCase()) &&
    property.isIndexable !== false &&
    !property.deletedAt &&
    property.visibility !== "private"
  );
}

export function isSaleProperty(property) {
  const transaction = [property.dealType, property.listingType, property.title, property.priceUnit]
    .join(" ").replace(/pre[- ]leased/gi, "").toLowerCase();
  return isIndexableProperty(property) && !/\b(rent|rental|lease|per month)\b/.test(transaction);
}

export async function readInventory(readPage) {
  const properties = [];
  for (let page = 1; ; page += 1) {
    const body = await readPage(page);
    const pages = Number(body?.pagination?.pages ?? 1);
    if (!Array.isArray(body?.data) || !Number.isInteger(pages) || pages < 0 ||
        (!body.data.length && (page > 1 || pages > 1)) || (page > 1 && pages < page)) {
      throw new Error("Incomplete public inventory");
    }
    properties.push(...body.data.map(reconcilePublicLandType));
    if (page >= pages) return properties;
  }
}

export function shortlistLocality(property) {
  const location = property.locationMaster?.name || property.location || "";
  return /^https?:/i.test(location) ? property.city : location || property.city;
}

export function shortlistType(property) {
  return /^plot$/i.test(propertyType(property)) && /agricult|farm/i.test(property.title || "")
    ? "Land use to confirm"
    : propertyType(property);
}

export function groupShortlist(properties) {
  const groups = new Map();
  for (const property of properties) {
    const label = [shortlistLocality(property), shortlistType(property)].filter(Boolean).join(" · ");
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(property);
  }
  return groups;
}

export function visitLink(property) {
  const key = property.slug || property._id;
  const reference = property.propertyCode || key;
  const message = `I'd like to request a visit for ${reference}. https://www.aksharestate.in/property/${encodeURIComponent(key)}`;
  return generateWhatsAppLink(propertyWhatsAppNumber(property), message) || generateWhatsAppLink("919998040233", message);
}

export function shortlistTitle(property) {
  if (/agricult|farmland/i.test(propertyType(property))) {
    const measured = property.measurement;
    const area = property.landArea || property.plotSize || property.area || (measured?.value && measured.unit && `${measured.value} ${measured.unit}`);
    return [area || "Agricultural land", shortlistLocality(property)].filter(Boolean).join(" in ");
  }
  const beds = Number(property.bhk || property.beds);
  if (beds > 0 && /apartment|flat/i.test(propertyType(property))) {
    return `${beds} BHK apartment`;
  }
  return property.title;
}
