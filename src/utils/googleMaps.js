const cityMapNames = new Map([
  ["ahmedabad", "Ahmedabad"],
  ["gandhinagar", "Gandhinagar"],
  ["viramgam", "Viramgam"],
  ["vigagam", "Viramgam"],
]);

function cityMapName(value) {
  return cityMapNames.get(String(value || "").trim().toLowerCase());
}

// Broad bounds for listings in India. Reject missing values and obvious data entry errors.
export function isSupportedMapPin(latitude, longitude) {
  return Number.isFinite(latitude) && latitude >= 6 && latitude <= 38 &&
    Number.isFinite(longitude) && longitude >= 68 && longitude <= 98;
}

export function publicPropertyMap(property = {}) {
  const map = property.map || {};
  // Keep the coordinate pair together. Never combine a partial new pin with an old one.
  const coordinates = map.latitude != null || map.longitude != null ? map : property;
  const { latitude, longitude } = coordinates;
  if (isSupportedMapPin(latitude, longitude)) {
    return { query: `${latitude},${longitude}`, zoom: 16, city: "" };
  }

  const [area, ...addressParts] = String(property.location || map.area || "").split(",");
  const city = cityMapName(area)
    || cityMapName(property.city || map.city)
    || addressParts.map(cityMapName).filter(Boolean).at(-1);
  return city ? { query: `${city}, Gujarat, India`, zoom: 12, city } : null;
}

export function publicGoogleMapsEmbedUrl(map) {
  if (!map) return "";
  return `https://maps.google.com/maps?q=${encodeURIComponent(map.query)}&z=${map.zoom}&output=embed`;
}

export function publicMapLabel(property = {}) {
  const map = property.map || {};
  const parts = [map.area || property.location, property.city || map.city, map.state];
  const unique = new Map(parts.flatMap((part) => String(part || "").split(","))
    .map((part) => part.trim()).filter(Boolean).map((part) => [part.toLowerCase(), part]));
  return [...unique.values()].join(", ");
}
