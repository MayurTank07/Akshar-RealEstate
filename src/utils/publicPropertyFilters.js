export function localityKey(value = "") {
  const key = String(value).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  return key === "vaisnodevi" ? "vaishnodevi" : key;
}

export function publicLocalities(...groups) {
  const labels = new Map();
  groups.flat().filter(Boolean).forEach(value => {
    const label = String(value).trim().replace(/\s+/g, " ");
    const key = localityKey(label);
    if (!key || /^https?:\/\//i.test(label) || labels.has(key)) return;
    labels.set(key, key === "vaishnodevi" ? "Vaishnodevi" : label.replace(/\b\p{L}/gu, char => char.toUpperCase()));
  });
  return [...labels.values()].sort((a,b) => a.localeCompare(b));
}

export function publicCategories(...groups) {
  return [...new Set(groups.flat().filter(Boolean).map(value => String(value).trim()))]
    .filter(value => !/^https?:\/\//i.test(value) && value.replace(/\s+/g, " ").toLowerCase() !== "new demo")
    .sort((a,b) => a.localeCompare(b));
}

export function isRentalListing(property = {}) {
  const listingType = String(property.listingType || "").trim().toLowerCase();
  if (["rent", "rental", "lease"].includes(listingType)) return true;
  if (["sale", "sell", "buy", "resale"].includes(listingType)) return false;
  const dealType = String(property.dealType || "").trim().toLowerCase();
  if (/\b(rent|rental|lease|rented)\b/.test(dealType.replace(/pre[- ]leased/gi, ""))) return true;
  if (property.isPreLeased || /\b(sale|sell|buy|resale|investment)\b/.test(dealType)) return false;
  return /\b(rent|rental|lease|per month|monthly)\b/i.test([property.title, property.priceUnit].join(" ").replace(/pre[- ]leased/gi, ""));
}
