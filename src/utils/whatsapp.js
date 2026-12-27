import { formatINR, parseINRAmount } from "./currency.js";
import { optimizedImageUrl } from "./imageSeo.js";
import { displayPropertyCode } from "./propertyCode.js";
import { BUSINESS_INFO, SITE_ORIGIN } from "../config/businessInfo.js";

export const DEFAULT_WHATSAPP_MESSAGE =
  "Hello Akshar Estate : The Property Hub, I would like to make an enquiry about your property services. Please share more details.";

export function normalizeWhatsAppNumber(phoneNumber = "") {
  const digits = String(phoneNumber).replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  if (digits.startsWith("0") && digits.length === 11) return `91${digits.slice(1)}`;
  return digits;
}

export function isValidWhatsAppNumber(phoneNumber = "") {
  const phone = normalizeWhatsAppNumber(phoneNumber);
  return phone.length >= 10 && phone.length <= 15;
}

export function generateWhatsAppLink(phoneNumber, message = DEFAULT_WHATSAPP_MESSAGE) {
  const phone = normalizeWhatsAppNumber(phoneNumber);
  if (!isValidWhatsAppNumber(phone)) return "";
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function generateWhatsAppShareLink(message = "") {
  const text = String(message || DEFAULT_WHATSAPP_MESSAGE).trim();
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

const sharePhotoExtensions = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export async function preparePropertySharePhoto(url, title, signal) {
  const photoUrl = optimizedImageUrl(url, { width: 1600, crop: "limit", format: "jpg" });
  const response = await fetch(photoUrl, { mode: "cors", signal });
  if (!response.ok) return null;
  const blob = await response.blob();
  const extension = sharePhotoExtensions[blob.type];
  if (!extension || !blob.size) return null;
  const slug = String(title || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return new File([blob], `${slug || "property"}-akshar-estate.${extension}`, { type: blob.type });
}

export async function prepareListingPhoto(photos, title, signal) {
  for (const url of new Set(photos.filter(Boolean))) {
    if (signal?.aborted) return null;
    try {
      const file = await preparePropertySharePhoto(url, title, signal);
      if (file) return file;
    } catch {
      if (signal?.aborted) return null;
    }
  }
  return null;
}

export function normalizeEnquirerName(value = "") {
  return String(value || "").replace(/\s+/g, " ").trim();
}

export function validateEnquirerName(value = "") {
  const name = normalizeEnquirerName(value);
  if (!name) return "Please enter your name to continue.";
  if (/^\d+$/.test(name.replace(/\s+/g, ""))) return "Please enter a valid name, not only numbers.";
  if (name.length < 2) return "Please enter at least 2 characters.";
  if (name.length > 80) return "Please keep the name under 80 characters.";
  return "";
}

export function storedEnquirerName() {
  if (typeof localStorage === "undefined") return "";
  return normalizeEnquirerName(localStorage.getItem("aksharWhatsappEnquirerName") || "");
}

export function saveEnquirerName(value = "") {
  const name = normalizeEnquirerName(value);
  if (typeof localStorage !== "undefined" && name) {
    localStorage.setItem("aksharWhatsappEnquirerName", name);
  }
  return name;
}

export function userDisplayName(user) {
  return normalizeEnquirerName(user?.name || [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.fullName || "");
}

function propertyPrice(property) {
  const amount = parseINRAmount(property?.priceAmount || property?.price);
  return amount > 0 ? formatINR(amount) : "Price on request";
}

function propertyArea(property) {
  const { area, measurement, landArea, plotArea, sqft } = property;
  const areaText = (/^\d/.test(String(area || "").trim()) && area) ||
    (measurement?.value && `${measurement.value} ${measurement.unit || "sq ft"}`) ||
    landArea || (plotArea && `${plotArea} sq ft`) || (sqft && `${sqft} sq ft`) || "";
  return normalizeEnquirerName(areaText)
    .replace(/^(\d[\d,]*(?:\.\d+)?)/, (value) => Number(value.replaceAll(",", "")).toLocaleString("en-IN", { maximumFractionDigits: 6 }))
    .replace(/\bsq\.?[ -]?(?:yds?|yards?)\b/gi, "sq yd")
    .replace(/\bsq\.?[ -]?(?:ft|feet)\b/gi, "sq ft");
}

function propertyHighlights(property) {
  const items = new Map();
  for (const value of [
    ...(property?.highlights || []),
    ...(property?.features || []),
    ...(property?.amenities || []),
    ...(property?.facilities || []),
  ]) {
    const item = normalizeEnquirerName(value);
    if (item && !items.has(item.toLowerCase())) items.set(item.toLowerCase(), item);
  }
  if (!items.size) {
    const rooms = property.bhk || property.beds;
    if (rooms) items.set("rooms", `${rooms} BHK`);
    if (property.developerName) items.set("developer", `By ${property.developerName}`);
    if (property.furnishing) items.set("furnishing", property.furnishing);
    if (property.availability === "Ready") items.set("ready", "Ready for possession");
  }
  if (/plots?/i.test(property.type || property.title)) {
    if (items.has("corner property") && items.has("gated community")) {
      items.delete("corner property");
      items.delete("gated community");
      items.set("corner plot", "Corner plot in a gated community");
    }
    if (items.has("main road touch")) items.set("main road touch", "Main-road access");
    if (items.has("road facing")) items.set("road facing", "Road-facing plot");
  }
  if (items.has("ready possession")) {
    items.delete("ready possession");
    items.set("ready possession", "Ready for possession");
  }
  const rows = [];
  if (items.has("corner plot")) {
    rows.push(`✓ ${items.get("corner plot")}`);
    items.delete("corner plot");
  }
  const highlights = [...items.values()].slice(0, rows.length ? 4 : 5);
  for (let index = 0; index < highlights.length; index += 2) {
    rows.push(`✓ ${highlights.slice(index, index + 2).join(" · ")}`);
  }
  return rows;
}

function shareHeading(property) {
  let title = normalizeEnquirerName(property.title || property.type || property.category || "Property")
    .replace(/\bresidencial\b/gi, "Residential")
    .replace(/\bbunglow\b/gi, "Bungalow")
    .replace(/\b(\d+)\s*b\s*h\s*k\b/gi, "$1 BHK")
    .replace(/\s+(?:for\s+)?sale$/i, " for Sale");
  if (/^residential plot\b/i.test(title) && property.features?.some(item => /^corner property$/i.test(item))) {
    title = title.replace(/^residential plot/i, "Residential Corner Plot");
  }
  const places = [property.locationMaster?.name, property.map?.area, property.location, property.city, property.map?.city]
    .map(normalizeEnquirerName)
    .filter((value) => value && !/^(?:https?:\/\/|www\.)/i.test(value));
  const titleIncludesPlace = places.some((place) => title.toLowerCase().includes(place.toLowerCase()));
  return titleIncludesPlace || !places.length ? title : `${title} in ${places[0]}`;
}

export function propertyWhatsAppNumber(property) {
  const broker = property?.broker || {};
  if (broker.hasDirectContact === false) return "";
  return broker.whatsapp || broker.phone || "";
}

export function propertyWhatsAppMessage(property, { customerName, countryCode, phone, recipientName, siteVisit }) {
  const name = normalizeEnquirerName(customerName);
  const label = displayPropertyCode(property.propertyCode, property.propertyId || "");
  const url = `${SITE_ORIGIN}/property/${encodeURIComponent(property.slug || property._id)}`;

  return [
    `Hi ${recipientName},`,
    "",
    `I'm *${name}*. I'd like to know more about this property.`,
    ...(siteVisit ? ["I'd also like to arrange a site visit."] : []),
    `📞 ${countryCode} ${phone}`,
    "",
    `🏡 *${shareHeading(property)}*`,
    ...(label ? [`Property ID: ${label}`] : []),
    url,
  ].join("\n");
}

export function propertyVisitWhatsAppLink(property, details) {
  const brokerNumber = propertyWhatsAppNumber(property);
  const uploader = property.shareContact;
  const uploaderNumber = uploader?.whatsapp || uploader?.phone;
  const recipient = isValidWhatsAppNumber(brokerNumber)
    ? { name: property.broker.name, number: brokerNumber }
    : isValidWhatsAppNumber(uploaderNumber)
      ? { name: uploader.name, number: uploaderNumber }
      : { name: "Akshar Estate", number: BUSINESS_INFO.phone };
  const name = normalizeEnquirerName(recipient.name);
  const recipientName = !name || name === "Akshar Estate" ? "Akshar Estate" : name.split(" ")[0];
  const message = propertyWhatsAppMessage(property, { ...details, recipientName });
  // The wa.me redirect can replace emoji with invalid characters in desktop WhatsApp.
  const phone = normalizeWhatsAppNumber(recipient.number);
  return `https://api.whatsapp.com/send/?phone=${phone}&text=${encodeURIComponent(message)}&type=phone_number&app_absent=0`;
}

export function propertyWhatsAppShareMessage(property = {}, options = {}) {
  const pageUrl = options.url || "";
  const label = displayPropertyCode(property.propertyCode, property.propertyId || "");
  const highlights = propertyHighlights(property);
  const uploader = property.shareContact || {};
  const name = normalizeEnquirerName(uploader.name);
  const phone = isValidWhatsAppNumber(uploader.phone) ? normalizeEnquirerName(uploader.phone) : "";
  const whatsapp = isValidWhatsAppNumber(uploader.whatsapp) ? normalizeEnquirerName(uploader.whatsapp) : phone;
  let contact = name ? `*${name}*` : "Use the property link to get in touch.";
  if (name && !phone && !whatsapp) {
    contact = `*${name}* · Akshar Estate office *${BUSINESS_INFO.phone}*`;
  } else if (name && phone && whatsapp && normalizeWhatsAppNumber(phone) !== normalizeWhatsAppNumber(whatsapp)) {
    contact = `Call *${name}* at *${phone}* or WhatsApp *${whatsapp}*`;
  } else if (name && (phone || whatsapp)) {
    const channel = phone && whatsapp ? "Call or WhatsApp" : phone ? "Call" : "WhatsApp";
    contact = `${channel} *${name}* at *${phone || whatsapp}*`;
  }

  return [
    "Dear Sir/Ma'am,",
    [
      `📍 *${shareHeading(property)}*`,
      `*${[propertyArea(property), propertyPrice(property)].filter(Boolean).join(" · ")}${/^per\s/i.test(property.priceUnit || "") ? " " + property.priceUnit : ""}*`,
      label && `Property ID ${label}`,
    ].filter(Boolean).join("\n"),
    highlights.length && ["*Key Highlights*", ...highlights].join("\n"),
    pageUrl && `*View photos and property details*\n${pageUrl}`,
    `*For price discussion or to arrange a site visit*\n${contact}`,
    "Akshar Estate · The Property HUB",
  ].filter(Boolean).join("\n\n");
}
