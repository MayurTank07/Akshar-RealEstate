import { unavailable } from "../src/utils/unavailable.js";
import { propertyMatchesPage, isSaleProperty, isIndexableProperty, readInventory } from "../src/utils/saleInventory.js";
import {
  INTENT_LANDING_PAGES,
  SALE_LANDING_PAGES,
  SITE_ORIGIN,
} from "../src/config/locationLandingPages.js";
import { isEditoriallyIndexableBlog } from "../src/utils/blogEditorial.js";
import { SEO_GUIDES } from "../src/config/seoGuides.js";
import { fetchPublicBlogs } from "../server/publicBlogs.js";

const API_BASE_URL =
  process.env.VITE_API_BASE_URL ||
  process.env.API_BASE_URL ||
  "https://akshar-realestate-backend.onrender.com/api";

const STATIC_PAGES = [
  { path: "/", lastmod: "2026-08-17" },
  { path: "/properties", lastmod: "2026-12-31" },
  { path: "/new-projects", lastmod: "2026-12-31" },
  { path: "/about", lastmod: "2026-12-31" },
  { path: "/services", lastmod: "2026-08-17" },
  { path: "/contact", lastmod: "2026-08-17" },
  { path: "/blog", lastmod: "2026-11-01" },
];

// Fixed publication dates; inventory revisions can advance these dates.
const LANDING_EDITORIAL_DATES = {
  "/properties-for-sale/ahmedabad": "2026-12-31",
  "/flats-for-sale/ahmedabad": "2027-01-01",
  "/2-bhk-flats-for-sale/gandhinagar": "2027-01-01",
  "/agricultural-land-for-sale/gandhinagar": "2027-01-01",
};

const SITEMAP_FILES = [
  "sitemap-pages.xml",
  "sitemap-properties.xml",
  "sitemap-locations.xml",
  "sitemap-property-types.xml",
  "sitemap-blog.xml",
];

function escapeXml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function absoluteUrl(pathname) {
  return `${SITE_ORIGIN}${pathname}`;
}

function cleanDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

async function fetchPublicProperties() {
  return readInventory(async (page) => {
    const response = await fetch(`${API_BASE_URL}/public/properties?limit=100&page=${page}&sort=createdAt&order=desc`, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error("Inventory unavailable");
    return response.json();
  });
}

function salePages() {
  return [
    ...SALE_LANDING_PAGES.regions.map((page) => ({ ...page, kind: "region", path: `/properties-for-sale/${page.slug}` })),
    ...SALE_LANDING_PAGES.localities.map((page) => ({ ...page, kind: "locality", path: `/properties-for-sale/${page.regionSlug}/${page.slug}` })),
  ];
}

function newestLastmod(matches) {
  return matches
    .map((property) => property.lastModifiedAt || property.updatedAt || property.publishedAt)
    .filter(Boolean)
    .sort()
    .at(-1) || "";
}

function dedupe(entries) {
  const seen = new Map();
  entries.forEach((entry) => {
    if (!entry?.path || entry.path.includes("?") || entry.path.includes("/admin") || entry.path.includes("/supervisor")) return;
    seen.set(entry.path, entry);
  });
  return [...seen.values()].sort((a, b) => a.path.localeCompare(b.path));
}

function activeInventoryPageEntries(properties, pages) {
  const indexableProperties = properties.filter(isSaleProperty);
  return pages.flatMap((page) => {
    const matches = indexableProperties.filter((property) => propertyMatchesPage(property, page));
    if (!page.verified || !page.intro || page.duplicateOf || !matches.length) return [];
    const lastmod = [newestLastmod(matches), LANDING_EDITORIAL_DATES[page.path]]
      .map(cleanDate).filter(Boolean).sort().at(-1) || "";
    return [{ path: page.path, lastmod }];
  });
}

function pageEntries() {
  return STATIC_PAGES;
}

function propertyEntries(properties) {
  return properties
    .filter(isIndexableProperty)
    .map((property) => ({
      path: `/property/${property.slug}`,
      lastmod: property.lastModifiedAt || property.updatedAt || property.publishedAt,
    }));
}

function locationEntries(properties) {
  return activeInventoryPageEntries(properties, salePages());
}

function propertyTypeEntries(properties) {
  return activeInventoryPageEntries(properties, INTENT_LANDING_PAGES.all);
}

function blogEntries(blogs) {
  return [...SEO_GUIDES, ...blogs]
    .filter(isEditoriallyIndexableBlog)
    .map((blog) => ({
      path: `/blog/${blog.slug}`,
      lastmod: blog.updatedAt || blog.publishedAt,
    }));
}

function urlEntry({ path, lastmod }) {
  return [
    "  <url>",
    `    <loc>${escapeXml(absoluteUrl(path))}</loc>`,
    cleanDate(lastmod) ? `    <lastmod>${escapeXml(cleanDate(lastmod))}</lastmod>` : "",
    "  </url>",
  ].filter(Boolean).join("\n");
}

function urlset(entries) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...dedupe(entries).map(urlEntry),
    '</urlset>',
  ].join("\n");
}

function sitemapIndex(files, feeds) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...files.map((file) => {
      const lastmod = feeds[file].map(entry => cleanDate(entry.lastmod)).filter(Boolean).sort().at(-1);
      return [
      "  <sitemap>",
      `    <loc>${escapeXml(absoluteUrl(`/${file}`))}</loc>`,
      cleanDate(lastmod) ? `    <lastmod>${escapeXml(cleanDate(lastmod))}</lastmod>` : "",
      "  </sitemap>",
    ].filter(Boolean).join("\n"); }),
    '</sitemapindex>',
  ].join("\n");
}

function requestedSitemap(req) {
  const url = new URL(req.url || "/sitemap.xml", "https://www.aksharestate.in");
  return url.pathname.split("/").pop() || "sitemap.xml";
}

async function serveSitemap(req, res) {
  const file = requestedSitemap(req);
  const [properties, blogs] = await Promise.all([fetchPublicProperties(), fetchPublicBlogs()]);
  const feeds = {
    "sitemap-pages.xml": pageEntries(),
    "sitemap-properties.xml": propertyEntries(properties),
    "sitemap-locations.xml": locationEntries(properties),
    "sitemap-property-types.xml": propertyTypeEntries(properties),
    "sitemap-blog.xml": blogEntries(blogs),
  };
  const indexFiles = SITEMAP_FILES.filter((item) => (feeds[item] || []).length > 0);

  const xml = file === "sitemap.xml"
    ? sitemapIndex(indexFiles, feeds)
    : urlset(feeds[file] || []);

  res.statusCode = SITEMAP_FILES.includes(file) || file === "sitemap.xml" ? 200 : 404;
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
  res.end(xml);
}

export default async function handler(req, res) {
  try {
    await serveSitemap(req, res);
  } catch {
    unavailable(res);
  }
}
