export function getPropertyCity(property) {
  if (property.city) return property.city;
  const parts = String(property.location || "").split(",");
  return parts[parts.length - 1]?.trim() || "";
}

const PUBLIC_PRIVATE_FIELDS = [
  "ownerName",
  "ownerSellerName",
  "sellerName",
  "contact",
  "dealCustomerName",
  "dealCustomerPhone",
  "dealCustomerEmail",
  "dealCustomerAddress",
  "dealDate",
  "dealSource",
  "dealEnquiryId",
  "finalPrice",
  "finalPriceAmount",
  "commission",
  "commissionAmount",
  "paymentDetails",
  "statusRemarks",
  "ownerUserId",
  "ownerRequestId",
  "assignedSupervisor",
  "assignedTo",
  "createdBy",
  "updatedBy",
  "statusUpdatedBy",
];

export function reconcilePublicLandType(property) {
  if (!/^plots?$/i.test(property.type || property.propertyType || "") || !/agricult|farm land/i.test(property.title || "")) return property;
  const place = property.locationMaster?.name || property.location || property.city;
  return { ...property, type: "Land", propertyType: "Land", category: "Land",
    title: place ? `Land for sale in ${place}` : "Land for sale",
    seoTitle: "", metaTitle: "", metaDescription: "", seoDescription: "" };
}

export function sanitizePublicProperty(property) {
  if (!property || typeof property !== "object") return property;
  const safe = { ...reconcilePublicLandType(property) };
  PUBLIC_PRIVATE_FIELDS.forEach((field) => delete safe[field]);
  const map = property.map || {};
  return {
    ...safe,
    map: {
      area: map.area || property.location || "",
      city: map.city || property.city || "",
      state: map.state || "",
    },
    broker: property.broker && typeof property.broker === "object"
      ? (() => {
          const hasDirectContact = property.broker.hasDirectContact !== false && Boolean(property.broker.whatsapp || property.broker.phone);
          return {
            name: property.broker.name || "Contact our property expert",
            phone: hasDirectContact ? property.broker.phone || "" : "",
            whatsapp: hasDirectContact ? property.broker.whatsapp || property.broker.phone || "" : "",
            hasDirectContact,
            designation: property.broker.designation || "Real Estate Expert",
            companyName: property.broker.companyName || "",
            avatar: property.broker.avatar || "",
          };
        })()
      : {
          name: "Contact our property expert",
          phone: "",
          whatsapp: "",
          hasDirectContact: false,
          designation: "Real Estate Expert",
          companyName: "Akshar Estate The Property HUB",
          avatar: "",
        },
  };
}

export function normalizeProperty(property, source = "pricing") {
  property = sanitizePublicProperty(property);
  const city = getPropertyCity(property);
  const areaText = String(property.area || "");
  const areaSqft = /(?:sq\.?\s*ft|square\s*feet|sqft)/i.test(areaText)
    ? Number.parseFloat(areaText.replace(/,/g, "")) || 0
    : 0;
  return {
    ...property,
    city,
    type: property.type || "Apartments",
    sqft: property.sqft || areaSqft,
    area: property.area || (property.sqft ? `${property.sqft} sq.ft` : ""),
    badge: property.badge || property.tag || "Featured",
    badgeColor:
      property.badgeColor ||
      (property.tag === "New" ? "bg-emerald-500" : property.tag === "Hot" ? "bg-orange-600" : "bg-blue-600"),
    status: property.status || "active",
    source: property.source || source,
  };
}

export function mergeProperties(primary = [], fallbackOrSource = "pricing", maybeSource = "pricing") {
  const source = typeof fallbackOrSource === "string" ? fallbackOrSource : maybeSource;
  const seen = new Set();
  const merged = [];

  primary.forEach((item) => {
    const property = normalizeProperty(item, source);
    const key = `${String(property.title).toLowerCase()}-${String(property.location).toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    merged.push(property);
  });

  return merged;
}
