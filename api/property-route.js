import { formatMetaDescription } from "../src/utils/metaDescription.js";
import { visitLink } from "../src/utils/saleInventory.js";
import { propertyHeroImage, propertyImageAlt } from "../src/utils/imageSeo.js";
import { campaignKeys, campaignSuffix } from "../src/utils/campaignParams.js";
import { reconcilePublicLandType, sanitizePublicProperty } from "../src/utils/propertyData.js";
import { unavailable } from "../src/utils/unavailable.js";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import path from "node:path";
import { getBhkIntentPage, getPropertyCityLocalityPage, getPropertyTypeIntentPage, getSaleLandingPage, slugifyLocation } from "../src/config/locationLandingPages.js";
import { PROPERTY_IMAGE_FALLBACK, imageSrcSet, optimizedImageUrl } from "../src/utils/imageSeo.js";
import { buildPropertyJsonLd, schemaScriptContent } from "../src/utils/structuredData.js";
import { priorityPropertySeo } from "../src/config/priorityPropertySeo.js";
import { isEditoriallyIndexableBlog } from "../src/utils/blogEditorial.js";

const API_BASE_URL =
  process.env.VITE_API_BASE_URL ||
  process.env.API_BASE_URL ||
  "https://akshar-realestate-backend.onrender.com/api";
const SITE_ORIGIN = (process.env.SITE_ORIGIN || process.env.FRONTEND_URL || "https://www.aksharestate.in").replace(/\/$/, "");
const OBJECT_ID_RE = /^[a-f\d]{24}$/i;
const PROPERTY_PATH_RE = /^\/property\/([^/?#]+)\/?/i;
const LEGACY_PRIORITY_SLUG_CODES = {
  "agriculture-land-for-sale-viramgam-ahmedabad-0068": "AETP-AHMD-0068",
  "4-bhk-apartment-for-sale-palaj-gandhinagar-0067": "AETP-GNR-0067",
  "agriculture-land-for-sale-gandhinagar-gandhinagar-0021": "AETP-GNR-0021",
  "plot-for-sale-viramgam-ahmedabad-0072": "AETP-VIRA-0072",
};

function firstQueryValue(value) {
  return Array.isArray(value) ? value[0] : value;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function compact(value, limit) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, limit);
}

function titleCase(value) {
  return String(value || "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function canonicalPath(slug) {
  return `/property/${slug}`;
}

function canonicalUrl(slug, property = {}) {
  const expectedPath = canonicalPath(slug);
  if (property.canonicalUrl) {
    try {
      const parsed = new URL(property.canonicalUrl);
      if (parsed.origin === SITE_ORIGIN && parsed.pathname === expectedPath) return property.canonicalUrl;
    } catch {
      // Fall back to the configured public origin below.
    }
  }
  return `${SITE_ORIGIN}${expectedPath}`;
}

async function fetchPropertyById(id) {
  const response = await fetch(`${API_BASE_URL}/public/properties/${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(12000) });
  if (response.status === 410) return { removed: true, status: 410 };
  if (response.status === 404) return { property: null, status: 404 };
  if (!response.ok) throw new Error("Property lookup unavailable");
  const body = await response.json();
  if (!body?.data?.slug) throw new Error("Incomplete property response");
  return { property: reconcilePublicLandType(body.data), status: response.status };
}

async function fetchPropertyBySlug(slug) {
  const response = await fetch(`${API_BASE_URL}/public/properties/slug/${encodeURIComponent(slug)}`, { signal: AbortSignal.timeout(12000) });
  if (response.status === 410) return { removed: true, status: 410 };
  if (response.status === 404) return { property: null, status: 404 };
  if (!response.ok) throw new Error("Property lookup unavailable");
  const body = await response.json();
  if (!body?.data?.slug) throw new Error("Incomplete property response");
  return { property: reconcilePublicLandType(body.data), status: response.status };
}

async function currentPrioritySlugForLegacy(legacySlug) {
  const code = LEGACY_PRIORITY_SLUG_CODES[legacySlug];
  if (!code) return "";
  const response = await fetch(`${API_BASE_URL}/public/properties?limit=100&page=1`, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("Legacy lookup unavailable");
  const body = await response.json();
  const property = (Array.isArray(body?.data) ? body.data : []).find((item) => item.propertyCode === code);
  return property?.status === "active" && property.isIndexable !== false && !property.deletedAt ? property.slug || "" : "";
}

async function fetchPublicProperties(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") search.set(key, value);
  });
  const response = await fetch(`${API_BASE_URL}/public/properties?${search.toString()}`, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) return [];
  const body = await response.json();
  return Array.isArray(body?.data) ? body.data : [];
}

async function fetchPublicBlogs(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") search.set(key, value);
  });
  const response = await fetch(`${API_BASE_URL}/public/blogs?${search.toString()}`, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) return [];
  const body = await response.json();
  return Array.isArray(body?.data) ? body.data.filter(isEditoriallyIndexableBlog) : [];
}

async function fetchRelatedProperties(property) {
  const city = property.city || "";
  const locality = property.locationMaster?.name || property.location || "";
  const bhk = property.bhk || property.beds || "";
  const priceAmount = Number(property.priceAmount || 0);
  const [sameLocation, sameType, sameBhkSource, sameCity, relatedBlogs] = await Promise.all([
    fetchPublicProperties({ location: property.location || property.locationMaster?.name || "", city: property.city || "", limit: 6 }),
    fetchPublicProperties({ type: property.type || property.propertyType || "", city: property.city || "", limit: 6 }),
    bhk ? fetchPublicProperties({ city, limit: 80 }) : Promise.resolve([]),
    fetchPublicProperties({ city, limit: 80 }),
    fetchPublicBlogs({ location: locality || city, limit: 3 }),
  ]);
  const seen = new Set([property._id, property.slug]);
  const unique = (items) => items.filter((item) => {
    const key = item.slug || item._id;
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return {
    sameLocation: unique(sameLocation).slice(0, 5),
    sameType: unique(sameType).slice(0, 5),
    sameBhk: unique(sameBhkSource.filter((item) => Number(item.bhk || item.beds || 0) === Number(bhk))).slice(0, 5),
    similarPrice: unique(sameCity.filter((item) => {
      const nextPrice = Number(item.priceAmount || 0);
      if (!priceAmount || !nextPrice) return false;
      return Math.abs(nextPrice - priceAmount) / priceAmount <= 0.2;
    })).slice(0, 5),
    relatedBlogs,
  };
}

function readIndexHtml() {
  const candidates = [
    path.join(process.cwd(), "dist", "index.html"),
    path.join(process.cwd(), "index.html"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return fs.readFileSync(candidate, "utf8");
  }
  return "<!doctype html><html lang=\"en-IN\"><head><meta charset=\"UTF-8\" /><meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" /><title>Akshar Estate: The Property Hub</title></head><body><div id=\"root\"></div><script type=\"module\" src=\"/src/main.jsx\"></script></body></html>";
}

function stripStaticSeo(html) {
  return html
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<meta\s+name=["']description["'][^>]*>\s*/gi, "")
    .replace(/<meta\s+name=["']robots["'][^>]*>\s*/gi, "")
    .replace(/<link\s+rel=["']canonical["'][^>]*>\s*/gi, "")
    .replace(/<meta\s+property=["']og:[^"']+["'][^>]*>\s*/gi, "")
    .replace(/<meta\s+name=["']twitter:[^"']+["'][^>]*>\s*/gi, "")
    .replace(/<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>\s*/gi, "")
    .replace(/<noscript>[\s\S]*?<\/noscript>\s*/gi, "");
}

function replaceRoot(html, body) {
  const root = `<div id="root">${body}</div>`;
  if (/<div id="root">[\s\S]*?<\/div>\s*(?=<script|<noscript|<\/body>)/i.test(html)) {
    return html.replace(/<div id="root">[\s\S]*?<\/div>\s*(?=<script|<noscript|<\/body>)/i, () => root);
  }
  return html.replace("</body>", `${root}</body>`);
}

function buildPropertyMeta(property, slug) {
  const title = compact(storedSeoTitle(property) || propertyPageTitle(property), 70);
  const description = propertyMetaDescription(property);
  const url = canonicalUrl(slug, property);
  const image = propertyImages(property)[0]?.url || "";
  const robots = property.isIndexable === false || isNoindexLifecycleStatus(property.status) ? "noindex,follow" : "index,follow,max-image-preview:large";

  return [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<meta name="robots" content="${escapeHtml(robots)}" />`,
    `<meta http-equiv="content-language" content="en-IN" />`,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:type" content="product" />`,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    `<meta property="og:locale" content="en_IN" />`,
    image ? `<meta property="og:image" content="${escapeHtml(image)}" />` : "",
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    image ? `<meta name="twitter:image" content="${escapeHtml(image)}" />` : "",
    jsonLdScript(buildPropertyJsonLd(property, {
      url,
      breadcrumbs: buildInternalLinks(property, {}).breadcrumbs,
    }), "akshar-schema-property-page"),
  ].filter(Boolean).join("\n    ");
}

const rendererFile = path.join(process.cwd(), "dist-ssr", "property.js");
const renderer = fs.existsSync(rendererFile) ? import(pathToFileURL(rendererFile).href) : null;

async function injectPropertyMeta(html, property, slug) {
  const meta = buildPropertyMeta(property, slug);
  const withoutTitle = stripStaticSeo(html).replace(/<html([^>]*)>/i, '<html lang="en-IN">');
  const withMeta = withoutTitle.includes("</head>")
    ? withoutTitle.replace("</head>", `    ${meta}\n  </head>`)
    : `${meta}\n${withoutTitle}`;
  const publicProperty = sanitizePublicProperty(property);
  const initialPage = renderer
    ? (await renderer).renderProperty(publicProperty, buildInitialPropertyPage(property, true))
    : buildInitialPropertyPage(property);
  const seed = JSON.stringify(publicProperty).replace(/</g, "\\u003c");
  return replaceRoot(withMeta.replace("</head>", () => `<script type="application/json" id="initial-property">${seed}</script></head>`), initialPage);
}

function jsonLdScript(data, id) {
  const idAttribute = id ? ` id="${escapeHtml(id)}"` : "";
  return `<script${idAttribute} type="application/ld+json">${schemaScriptContent(data)}</script>`;
}

function isUrlLike(value) {
  return /^https?:\/\//i.test(String(value || "")) || /maps\.app\.goo\.gl|goo\.gl\/maps|google\.com\/maps/i.test(String(value || ""));
}

function cleanPropertyText(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function propertyLocation(property) {
  const rawLocation = property.locationMaster?.name || property.location || property.map?.area || "";
  const location = isUrlLike(rawLocation) ? "" : cleanPropertyText(rawLocation);
  const city = isUrlLike(property.city) ? "" : cleanPropertyText(property.city || property.map?.city || "");
  if (location && city && !new RegExp(`\\b${escapeRegExp(city)}\\b`, "i").test(location)) return `${location}, ${city}`;
  return location || city;
}

function escapeRegExp(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function propertyKind(property) {
  const rawType = property.type || property.propertyType || "Property";
  const cleanType = cleanPropertyText(rawType)
    .replace(/\b(for\s+sale|for\s+rent|sale|rent|lease)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim() || "Property";
  if (property.bhk && !/\bbhk\b/i.test(cleanType)) return `${property.bhk} BHK ${cleanType}`;
  return cleanType;
}

function listingAction(property) {
  const listingType = property.listingType || property.dealType || "";
  return /rent|lease/i.test(listingType) ? "Rent" : "Sale";
}

function lifecycleStatus(property) {
  return String(property?.status || "available").trim().toLowerCase();
}

function lifecycleLabel(property) {
  const status = lifecycleStatus(property);
  if (status === "active") return "Available";
  return status.replace(/-/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

function isClosedLifecycleStatus(status) {
  return ["sold", "rented"].includes(String(status || "").trim().toLowerCase());
}

function isNoindexLifecycleStatus(status) {
  return ["draft", "inactive", "deleted", "pending"].includes(String(status || "").trim().toLowerCase());
}

function propertyPageTitle(property) {
  const priorityHeading = priorityPropertySeo(property)?.heading;
  if (priorityHeading) return priorityHeading;
  return `${propertyKind(property)} for ${listingAction(property)} in ${propertyLocation(property) || "Gujarat"}`;
}

function storedSeoTitle(property) {
  const prioritySeo = priorityPropertySeo(property);
  if (prioritySeo?.title) return prioritySeo.title;
  const title = cleanPropertyText(property.seoTitle);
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

function propertyMetaDescription(property) {
  const price = priceLabel(property);
  const area = primaryAreaLabel(property);
  const details = [area, price && `priced at ${price}`].filter(Boolean).join(", ");
  const identity = `${propertyKind(property)} for ${listingAction(property).toLowerCase()} in ${propertyLocation(property) || "Gujarat"}`;
  const generated = formatMetaDescription(
    `${identity}${details ? ` with ${details}` : ""}. See photos and arrange a visit.`,
    `${identity}. See property details and photos.`
  );
  return formatMetaDescription(storedMetaDescription(property), generated);
}

function propertyImages(property) {
  const urls = Array.from(new Set([property.image, ...(property.gallery || []), ...(property.images || [])].filter(Boolean)));
  const safeUrls = urls.length ? urls : [PROPERTY_IMAGE_FALLBACK];
  return safeUrls.map((url, index) => ({ url, alt: propertyImageAlt(property, index) }));
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

function formatArea(value, label) {
  if (!value) return "";
  return `${value} sq.ft ${label}`;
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

function localMarketContext(property) {
  const location = propertyLocation(property);
  const key = slugifyLocation(location);
  if (key.includes("palaj")) {
    return "Palaj is a Gandhinagar growth pocket for buyers comparing plotted and residential options near IIT Gandhinagar-side movement, Dhanap, Pethapur, Kudasan and city access roads.";
  }
  if (key.includes("dhanap")) return "Dhanap is a Gandhinagar village where land buyers should compare the exact survey parcel, approach road, land records and access to the capital city.";
  if (key.includes("dashela")) return "Dashela is in Gandhinagar district. Agricultural land buyers should verify the village record, parcel boundaries, road access and permitted use for this specific holding.";
  if (key.includes("jhakhora")) return "Jhakhora is in Gandhinagar district. Compare the exact land parcel, approach road and title documents before treating it as a farmhouse or investment option.";
  if (key.includes("viramgam")) return "Viramgam buyers should confirm the exact project location, plot boundaries, infrastructure status and travel time to their regular destinations.";
  if (key.includes("kudasan")) {
    return "Kudasan is preferred for apartment and commercial demand between Gandhinagar, GIFT City, Sargasan and Infocity-side routes.";
  }
  if (key.includes("shela")) {
    return "Shela is a south-west Ahmedabad growth location with apartment, plotted and family-housing demand near South Bopal, SP Ring Road and club-side corridors.";
  }
  if (key.includes("ahmedabad")) {
    return "Ahmedabad offers mature residential, commercial and plotted property demand across west, north, south and ring-road corridors.";
  }
  if (key.includes("gandhinagar")) {
    return "Gandhinagar attracts buyers looking near civic offices, education hubs, GIFT City access, planned sectors and emerging residential pockets.";
  }
  return `${location || "This Gujarat location"} is covered by Akshar Estate for verified property enquiries, supervisor contact and active inventory updates.`;
}

function generatedPropertyDescription(property) {
  const kind = propertyKind(property);
  const action = listingAction(property).toLowerCase();
  const location = propertyLocation(property) || "Gujarat";
  const price = priceLabel(property);
  const area = primaryAreaLabel(property);
  const facts = [
    area && `a listed area of ${area}`,
    price && `a quoted price of ${price}`,
    property.propertyStatus && `${property.propertyStatus.toLowerCase()} possession/status information`,
    property.nearbyLandmarks && `nearby landmark context including ${property.nearbyLandmarks}`,
  ].filter(Boolean);
  const factSentence = facts.length
    ? ` The listing includes ${facts.join(", ")}.`
    : " The Akshar Estate team can confirm current price, exact area, possession and site details on enquiry.";
  return `${titleCase(kind)} for ${action} in ${location}.${factSentence} ${localMarketContext(property)} Ask Akshar Estate to confirm availability and arrange a site visit.`;
}

function publicDescription(property) {
  const prioritySeo = priorityPropertySeo(property);
  if (prioritySeo?.answer) return prioritySeo.answer;
  const saved = cleanPropertyText(property.description);
  if (saved.length >= 80 && !/thoughtfully presented|https?:\/\/|verified Ahmedabad market guidance/i.test(saved)) return saved;
  return generatedPropertyDescription(property);
}

function mapLabel(property) {
  return property.address || property.map?.address || propertyLocation(property) || "Map location available on request";
}

function section(title, body) {
  if (!body) return "";
  return `<section><h2>${escapeHtml(title)}</h2>${body}</section>`;
}

function detailList(items) {
  const rows = items.filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== "");
  if (!rows.length) return "";
  return `<dl>${rows.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl>`;
}

function linkList(items) {
  const links = items.filter(Boolean);
  if (!links.length) return "";
  return `<ul>${links.map((item) => `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a></li>`).join("")}</ul>`;
}

function documentChecklist(property) {
  const isLand = /agricult|farm|land/i.test(propertyKind(property));
  const isPlot = /plot/i.test(propertyKind(property));
  const common = [
    "Seller identity and authority to sell",
    "Current title and ownership chain",
    "Latest price, dues and availability",
    "Exact site boundaries and access",
  ];
  if (isLand) return [...common, "Survey number and latest 7/12 or applicable land record", "Agricultural zoning, permitted use and transfer eligibility", "Water, electricity and approach-road status"];
  if (isPlot) return [...common, "Approved layout and plot measurement", "NA/NOC, zoning and development permission where applicable", "Road width, utilities and possession timeline"];
  return [...common, "RERA and sanctioned-plan details where applicable", "Carpet area, parking and possession commitment", "Maintenance, taxes and total purchase cost"];
}

function plainList(items) {
  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
}

function priorityFaqs(property) {
  const prioritySeo = priorityPropertySeo(property);
  if (!prioritySeo) return [];
  const location = propertyLocation(property) || "Gujarat";
  const area = primaryAreaLabel(property) || "the listed area";
  const price = priceLabel(property) || "the current asking price";
  return [
    {
      question: `What are the main details of ${property.propertyCode}?`,
      answer: `${property.propertyCode} is an active ${propertyKind(property).toLowerCase()} listing in ${location}, with ${area} and an asking price of ${price}.`,
    },
    {
      question: "What should be verified before a site visit?",
      answer: documentChecklist(property).join("; ") + ".",
    },
    {
      question: "Is the price and availability final?",
      answer: "Price, availability and transaction terms can change. Confirm the latest details with Akshar Estate before travelling, paying a token or signing any document.",
    },
  ];
}

function faqMarkup(property) {
  const faqs = priorityFaqs(property);
  if (!faqs.length) return "";
  return faqs.map(({ question, answer }) => `<details><summary><strong>${escapeHtml(question)}</strong></summary><p>${escapeHtml(answer)}</p></details>`).join("");
}

function imageAttributes(image, {
  width = 1200,
  height = 800,
  widths = [480, 768, 1024, 1200],
  sizes = "100vw",
  loading = "lazy",
  fetchPriority = "",
} = {}) {
  const src = optimizedImageUrl(image.url, { width, height });
  const srcset = imageSrcSet(image.url, { widths, aspectRatio: width / height });
  return [
    `src="${escapeHtml(src)}"`,
    `srcset="${escapeHtml(srcset)}"`,
    `sizes="${escapeHtml(sizes)}"`,
    `width="${width}"`,
    `height="${height}"`,
    `loading="${escapeHtml(loading)}"`,
    `decoding="async"`,
    fetchPriority ? `fetchpriority="${escapeHtml(fetchPriority)}"` : "",
    `alt="${escapeHtml(image.alt)}"`,
  ].filter(Boolean).join(" ");
}

function propertyLink(property) {
  return property?.slug ? canonicalPath(property.slug) : "";
}

function cityLandingHref(city) {
  const citySlug = slugifyLocation(city);
  return getSaleLandingPage(citySlug)?.path || getPropertyCityLocalityPage(city)?.path || (citySlug ? `/properties-for-sale/${citySlug}` : "/properties");
}

function localityLandingHref(city, locality) {
  const citySlug = slugifyLocation(city);
  const localitySlug = slugifyLocation(locality);
  return getSaleLandingPage(citySlug, localitySlug)?.path || cityLandingHref(city);
}

function sameBhkHref(property, city, locality) {
  const bhk = Number(property.bhk || property.beds || 0);
  if (!bhk) return "";
  const clean = getBhkIntentPage(slugifyLocation(city), slugifyLocation(locality), `${bhk}-bhk`);
  return clean?.path || localityLandingHref(city, locality);
}

function propertyTypeHref(property, city, locality) {
  const type = property.type || property.propertyType || "";
  const normalizedType = slugifyLocation(type);
  const locationSlug = slugifyLocation(locality || city);
  const citySlug = slugifyLocation(city);
  const prefix = /agricult|farm/.test(normalizedType)
    ? "agricultural-land-for-sale"
    : /plot/.test(normalizedType)
      ? "plots-for-sale"
      : /flat|apartment/.test(normalizedType)
        ? "flats-for-sale"
    : /commercial|office|shop|retail/.test(normalizedType)
      ? "commercial-property"
      : /industrial|warehouse|factory/.test(normalizedType)
        ? "industrial-property"
        : "";
  if (!prefix) return localityLandingHref(city, locality);
  return getPropertyTypeIntentPage(prefix, locationSlug)?.path || getPropertyTypeIntentPage(prefix, citySlug)?.path || localityLandingHref(city, locality);
}

function buildInternalLinks(property, related = {}) {
  const city = property.city || "";
  const locality = property.locationMaster?.name || property.location || "";
  const distinctLocality = locality && slugifyLocation(locality) !== getPropertyCityLocalityPage(city)?.slug;
  const type = property.type || property.propertyType || "";
  const nearbyLinks = String(property.nearbyLandmarks || "")
    .split(/[,.;\n]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 3)
    .slice(0, 4)
    .map((item) => ({ label: `Properties near ${item} in ${city || "Gujarat"}`, href: localityLandingHref(city, locality) }));
  const bhk = Number(property.bhk || property.beds || 0);
  const priceLabel = property.price ? `Properties around ${property.price} in ${city || "Gujarat"}` : `Similar price properties in ${city || "Gujarat"}`;
  const relatedBlogLinks = (related.relatedBlogs || []).map((blog) => ({ label: blog.title, href: `/blog/${blog.slug}` }));

  return {
    breadcrumbs: [
      { label: "Home", href: "/" },
      { label: "Properties", href: "/properties" },
      city && { label: city, href: cityLandingHref(city) },
      distinctLocality && { label: locality, href: localityLandingHref(city, locality) },
      { label: property.title || propertyPageTitle(property), href: canonicalPath(property.slug) },
    ].filter(Boolean),
    core: [
      city && { label: `Properties for sale in ${city}`, href: cityLandingHref(city) },
      distinctLocality && { label: `Properties for sale in ${locality}`, href: localityLandingHref(city, locality) },
      bhk && { label: `${bhk} BHK properties in ${locality || city}`, href: sameBhkHref(property, city, locality) },
      type && { label: `${type} properties in ${locality || city}`, href: propertyTypeHref(property, city, locality) },
      property.price && { label: priceLabel, href: cityLandingHref(city) },
      ...nearbyLinks,
    ].filter(Boolean),
    similar: (related.sameType || []).map((item) => ({ label: item.title || propertyPageTitle(item), href: propertyLink(item) })),
    sameLocation: (related.sameLocation || []).map((item) => ({ label: item.title || propertyPageTitle(item), href: propertyLink(item) })),
    sameBhk: (related.sameBhk || []).map((item) => ({ label: item.title || propertyPageTitle(item), href: propertyLink(item) })),
    similarPrice: (related.similarPrice || []).map((item) => ({ label: item.title || propertyPageTitle(item), href: propertyLink(item) })),
    relatedBlogs: relatedBlogLinks,
  };
}

function relatedSections(property, related) {
  const links = buildInternalLinks(property, related);
  return `
        ${section("Similar Properties", linkList(links.similar) || "<p>Similar active properties will appear here as inventory updates.</p>")}
        ${section("Properties in the Same Location", linkList(links.sameLocation) || "<p>More active properties in this location will appear here as inventory updates.</p>")}
        ${section("Same BHK Properties", linkList(links.sameBhk) || "<p>Same BHK active properties will appear here as inventory updates.</p>")}
        ${section("Same Property Type", linkList(links.similar) || "<p>Same property type listings will appear here as inventory updates.</p>")}
        ${section("Similar Price Range", linkList(links.similarPrice) || "<p>Similar price range listings will appear here as inventory updates.</p>")}
        ${section("Related Property Guides", linkList(links.relatedBlogs) || "<p>Related Akshar Estate property guides will appear here after editorial review.</p>")}
  `;
}

function buildInitialPropertyPage(property, factsOnly = false) {
  const title = propertyPageTitle(property);
  const description = publicDescription(property);
  const images = propertyImages(property);
  const broker = property.broker || {};
  const links = buildInternalLinks(property, {});
  const status = property.propertyStatus || lifecycleLabel(property);
  const lifecycle = lifecycleStatus(property);
  const lifecycleNotice = isClosedLifecycleStatus(lifecycle)
    ? `<aside style="border:1px solid #fecdd3;background:#fff1f2;color:#9f1239;padding:16px;border-radius:10px;margin:20px 0"><strong>This property is ${escapeHtml(lifecycleLabel(property))}.</strong><p style="margin:8px 0 0">The previous listing details are retained for reference. Contact Akshar Estate for similar available properties in ${escapeHtml(propertyLocation(property) || "this area")}.</p></aside>`
    : lifecycle === "inactive"
      ? `<aside style="border:1px solid #e2e8f0;background:#f8fafc;color:#475569;padding:16px;border-radius:10px;margin:20px 0"><strong>This property is currently inactive.</strong><p style="margin:8px 0 0">It is not shown in public listing results while the Akshar Estate team reviews availability.</p></aside>`
      : "";
  const lastUpdated = formatDate(property.lastModifiedAt || property.updatedAt);
  const area = primaryAreaLabel(property);
  const price = priceLabel(property);
  const prioritySeo = priorityPropertySeo(property);
  const listingFacts = detailList([
    ["Property status", status],
    ["Last updated", lastUpdated],
    ["Property type", propertyKind(property)],
    ["Listing type", listingAction(property)],
    ["Location", propertyLocation(property)],
    ["Price", price || property.price || "Price on request"],
    ["Primary area", area || "Available on request"],
    ["Property code", property.propertyCode],
  ]);
  const plotDetails = /plot|land/i.test(propertyKind(property))
    ? section("Plot Details", `<p>${escapeHtml(localMarketContext(property))}</p>${detailList([
        ["Plot area", property.area || (property.plotArea ? `${property.plotArea} sq.ft` : "")],
        ["Plot size", property.plotSize],
        ["Road access", property.roadAccess || "Confirm current road access with Akshar Estate"],
        ["Facing", property.facing],
        ["Zoning", property.zoning],
        ["Water availability", property.waterAvailability],
        ["Electricity availability", property.electricityAvailability],
        ["Ownership", property.ownership],
        ["Legal notes", property.legalNotes],
      ])}`)
    : "";

  const intro = `
    <main class="akshar-property-seo" style="max-width:1120px;margin:0 auto;padding:32px 20px;font-family:Arial,sans-serif;line-height:1.6;color:#0f172a">
      <nav aria-label="Breadcrumb" style="font-size:14px;margin-bottom:16px">
        ${links.breadcrumbs.map((item, index) => `${index ? " / " : ""}<a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>`).join("")}
      </nav>
      <article>
        <header>
          <p style="margin:0 0 8px;color:#2563eb;font-weight:700">Akshar Estate: The Property Hub listing</p>
          <h1 style="font-size:32px;line-height:1.2;margin:0 0 12px">${escapeHtml(title)}</h1>
          <p>${escapeHtml(propertyLocation(property))}</p>
        </header>
        ${lifecycleNotice}
        ${images.length ? `<figure><img ${imageAttributes(images[0], { ...propertyHeroImage, loading: "eager", fetchPriority: "high" })} style="width:100%;height:auto;border-radius:12px" /><figcaption>${escapeHtml(images[0].alt)}</figcaption></figure>` : ""}
  `;
  return `${factsOnly ? '<article class="wf-container py-6">' : intro}
        ${section("Property Overview", `<p>${escapeHtml(description)}</p>${listingFacts}`)}
        ${prioritySeo ? section("Quick Answer", `<p><strong>${escapeHtml(prioritySeo.answer)}</strong></p>`) : ""}
        ${plotDetails}
        ${section("Price", `<p>${escapeHtml(price || property.price || "Price on request")}</p>`)}
        ${section("Carpet Area", `<p>${escapeHtml(formatArea(property.carpetArea, "carpet area") || "Available on request")}</p>`)}
        ${section("Built-up Area", `<p>${escapeHtml(formatArea(property.builtUpArea, "built-up area") || (property.sqft ? `${property.sqft} sq.ft` : "Available on request"))}</p>`)}
        ${section("Local Property Context", `<p>${escapeHtml(localMarketContext(property))}</p>`)}
        ${section("Amenities", property.amenities?.length ? linkList(property.amenities.map((item) => ({ label: `${item} properties in ${property.location || property.city || "Gujarat"}`, href: localityLandingHref(property.city, property.location) }))) : "<p>Amenities available on request.</p>")}
        ${section("Furnishing", `<p>${escapeHtml(property.furnishing || "Available on request")}</p>`)}
        ${section("Floor Details", `<p>${escapeHtml([property.floor || property.floorNumber, property.totalFloors ? `Total floors: ${property.totalFloors}` : ""].filter(Boolean).join(", ") || "Available on request")}</p>`)}
        ${section("Parking", `<p>${escapeHtml(property.parking || "Available on request")}</p>`)}
        ${section("Possession", `<p>${escapeHtml(property.possessionStatus || property.availability || property.constructionStatus || "Available on request")}</p>`)}
        ${section("Project or Society", `<p>${escapeHtml(property.projectName || property.societyName || property.topProject || "Available on request")}</p>`)}
        ${section("Address", `<p>${escapeHtml(property.address || property.map?.address || propertyLocation(property) || "Available on request")}</p>`)}
        ${section("Map", `<p>${escapeHtml(mapLabel(property))}</p>`)}
        ${section("Nearby Landmarks", `<p>${escapeHtml(property.nearbyLandmarks || "Nearby landmark details available on request.")}</p>`)}
        ${prioritySeo ? section("Documents to Check", plainList(documentChecklist(property))) : ""}
        ${prioritySeo ? section("Site Visit Guidance", `<p>Confirm the latest availability, asking price, meeting point and assigned supervisor before travelling. During the visit, compare the physical boundaries, road access, surroundings and utilities with the listing and available documents.</p>`) : ""}
        ${prioritySeo ? section("Frequently Asked Questions", faqMarkup(property)) : ""}
        ${section("Assigned Supervisor", detailList([
          ["Name", broker.name || "Contact our property expert"],
          ["Phone", broker.phone || "Available after assignment"],
          ["Company", broker.companyName || "Akshar Estate The Property Hub"],
        ]))}
        ${section("Contact This Property", `<p><a href="${escapeHtml(broker.phone ? `tel:${String(broker.phone).replace(/[^\d+]/g, "")}` : "/contact")}">Call Akshar Estate about this property</a></p><p><a href="${escapeHtml(visitLink(property))}">Ask on WhatsApp</a></p>`)}
        <!--related-property-links-->
        ${section("Internal Links", linkList(links.core))}
        ${images.length > 1 ? section("Property Images", `<ul>${images.slice(1).map((image) => `<li><img ${imageAttributes(image, { width: 320, height: 220, widths: [160, 240, 320], sizes: "240px" })} style="max-width:240px;height:auto" /></li>`).join("")}</ul>`) : ""}
      </article>
    ${factsOnly ? "" : "</main>"}`;
}

function redirect(res, location) {
  res.writeHead(301, {
    Location: location,
    "Cache-Control": "public, max-age=3600",
  });
  res.end();
}

function notFound(res) {
  res.statusCode = 404;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end("<!doctype html><html><head><title>Property Not Found | Akshar Estate</title><meta name=\"robots\" content=\"noindex\" /></head><body><h1>Property Not Found</h1><p>The property you are looking for is unavailable.</p></body></html>");
}

function gone(res) {
  res.statusCode = 410;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
  res.end("<!doctype html><html><head><title>Property Removed | Akshar Estate</title><meta name=\"robots\" content=\"noindex,follow\" /></head><body><h1>Property Removed</h1><p>This property has been deleted or permanently removed from public inventory.</p><p><a href=\"/properties\">Browse available properties</a></p></body></html>");
}

export default async function handler(req, res) {
  try {
    const url = new URL(req.url || "", "https://www.aksharestate.in");
    const rawKeyFromPath = PROPERTY_PATH_RE.exec(url.pathname)?.[1];
    const oldIdParam = firstQueryValue(req.query?.id) || url.searchParams.get("id") || firstQueryValue(req.query?.property) || url.searchParams.get("property") || "";
    const rawKey = firstQueryValue(req.query?.key) || rawKeyFromPath || oldIdParam || "";
    const decodedKey = decodeURIComponent(String(rawKey)).trim().replace(/^\/+|\/+$/g, "");
    if (!decodedKey) {
      notFound(res);
      return;
    }

    const hasTrailingSlash = url.pathname.endsWith("/") || firstQueryValue(req.query?.slash) === "1";
    const extraQueryKeys = [...url.searchParams.keys()].filter((key) => !["key", "slash"].includes(key) && !campaignKeys.has(key));
    const hasQueryNoise = extraQueryKeys.length > 0;

    if (OBJECT_ID_RE.test(decodedKey)) {
      const result = await fetchPropertyById(decodedKey);
      if (result?.removed) {
        gone(res);
        return;
      }
      const property = result?.property;
      if (!property?.slug) {
        notFound(res);
        return;
      }
      redirect(res, canonicalPath(property.slug) + campaignSuffix(url));
      return;
    }

    const normalizedSlug = decodedKey.toLowerCase();
    const result = await fetchPropertyBySlug(normalizedSlug);
    if (result?.removed) {
      gone(res);
      return;
    }
    const property = result?.property;
    if (!property?.slug) {
      const currentSlug = await currentPrioritySlugForLegacy(normalizedSlug);
      if (currentSlug) {
        redirect(res, canonicalPath(currentSlug) + campaignSuffix(url));
        return;
      }
      notFound(res);
      return;
    }

    if (decodedKey !== property.slug || hasTrailingSlash || hasQueryNoise) {
      redirect(res, canonicalPath(property.slug) + campaignSuffix(url));
      return;
    }

    const html = await injectPropertyMeta(readIndexHtml(), property, property.slug);
    const [primary, footer] = html.split("<!--related-property-links-->");
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60, stale-while-revalidate=30");
    // Send the property and its hero image while related listings are fetched.
    if (res.write) res.write(primary);
    const related = await fetchRelatedProperties(property).catch(() => ({}));
    const ending = relatedSections(property, related) + footer;
    res.end(res.write ? ending : primary + ending);
  } catch (error) {
    console.error("Property route handler failed", error);
    unavailable(res);
  }
}
