import snapshot from "../data/googleReviews.json" with { type: "json" };
export const defaultReviewSection = {
  eyebrow: "Customer experiences", title: "Property advice.", titleAccent: "In our customers’ words.",
  subtitle: "From comparing properties to buying and selling, read what customers have shared about working with Akshar Estate.",
  enabled: true, showGoogleSummary: true,
  rating: snapshot.rating, totalReviews: snapshot.totalReviews, profileUrl: snapshot.profileUrl, checkedAt: snapshot.checkedAt,
  items: snapshot.reviews.map((review, index) => ({ ...review, id: `google-${index + 1}`, source: "google", enabled: true })),
};
export function googleReviewUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === "google.com" || url.hostname.endsWith(".google.com") || ["maps.app.goo.gl", "g.page"].includes(url.hostname)) ? url.href : "";
  } catch { return ""; }
}
export function reviewSection(value) {
  const section = { ...defaultReviewSection, ...(value && typeof value === "object" && !Array.isArray(value) ? value : {}) };
  return { ...section, rating: Math.max(1, Math.min(5, Number(section.rating) || 5)),
    profileUrl: googleReviewUrl(section.profileUrl),
    items: (Array.isArray(section.items) ? section.items : []).filter(item => item && item.enabled !== false && String(item.name || "").trim()).map(item => ({ ...item, name: String(item.name).trim(), text: String(item.text || ""), source: item.source === "google" ? "google" : "customer", rating: Math.max(1, Math.min(5, Number(item.rating) || 5)), profileUrl: googleReviewUrl(item.profileUrl) })),
  };
}
