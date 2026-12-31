import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import useAuth from "../contexts/useAuth";
import { publicApi } from "../services/api";
import { readInventory, isSaleProperty } from "../utils/saleInventory";
import ListingCard from "./ListingCard";
import { normalizeProperty } from "../utils/propertyData";
import { activePriorityProperties } from "../config/priorityPropertySeo";
import { watchInventoryUpdates } from "../utils/inventoryRefresh.js";
import { hasStock } from "../utils/stockLanding";

export default function Properties({ onInventory } = {}) {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let pending = false;

    const loadInventory = async ({ background = false } = {}) => {
      if (pending) return;
      pending = true;
      try {
        const items = await readInventory(page =>
          publicApi.properties({ limit: 100, page, sort: "createdAt", order: "desc" }, { cache: "no-store" })
        );
        if (!active) return;
        const normalized = items.map(property => normalizeProperty(property, "home"));
        setProperties(normalized);
        setError("");
        onInventory?.(normalized.filter(isSaleProperty));
      } catch (err) {
        if (active && !background) setError(err.message || "Unable to load live properties.");
      } finally {
        pending = false;
        if (active) setLoading(false);
      }
    };

    loadInventory();
    const stopWatching = watchInventoryUpdates(() => loadInventory({ background: true }));
    return () => {
      active = false;
      stopWatching();
    };
  }, [onInventory]);

  const saleProperties = properties.filter(isSaleProperty);
  const priorityProperties = activePriorityProperties(properties);
  const featuredByAdmin = saleProperties.filter(property => property.featured || property.tag === "Featured" || property.badge === "Featured");
  const featuredProperties = [...new Map(
    [...priorityProperties, ...featuredByAdmin].map(property => [String(property._id || property.id || property.slug || property.propertyCode), property])
  ).values()];
  const recentlyAdded = properties.slice(0, 8);
  const sections = [
    { id: "priority", title: "Featured Properties", eyebrow: "Selected properties", items: featuredProperties },
    { id: "recent", title: "Recently added properties", eyebrow: "Latest listings", items: recentlyAdded },
    { id: "new-projects", title: "New projects", eyebrow: "Fresh launches", items: saleProperties.filter((property) => property.isNewProject) },
    { id: "popular", title: "Popular properties", eyebrow: "High demand", items: saleProperties.filter((property) => property.tag === "Hot") },
  ];
  const shop = saleProperties.find(item => item.slug === "shop-for-sale-ahmedabad-ahmedabad-0065");
  const browseLinks = [
    hasStock(saleProperties, "/agricultural-land-for-sale/gandhinagar") && ["Gandhinagar farmland", "/agricultural-land-for-sale/gandhinagar"],
    hasStock(saleProperties, "/plots-for-sale/palaj") && ["Palaj plots", "/plots-for-sale/palaj"],
    shop && ["Ahmedabad shop", `/property/${shop.slug}`],
  ].filter(Boolean);

  return (
    <section id="properties" className="bg-slate-50 py-12 sm:py-16">
      <div className="wf-container">
        <div className="mb-8 flex flex-col gap-3 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-blue-600">Available properties</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 md:text-4xl">Land, plots and property for sale</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">Start with a location or explore the listings below.</p>
          </div>
          <Link to="/properties" className="inline-flex shrink-0 items-center gap-2 text-sm font-bold text-blue-700 hover:text-blue-900">
            View all properties <ArrowRight size={17} />
          </Link>
        </div>
        {browseLinks.length > 0 && (
          <nav aria-label="Browse available properties" className="mb-9 grid gap-3 sm:grid-cols-3">
            {browseLinks.map(([label, href]) => (
              <Link key={href} to={href} className="group flex min-h-14 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-800 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:text-blue-700 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:text-base">
                <span>{label}</span><ArrowRight size={18} className="shrink-0 text-blue-600 transition group-hover:translate-x-0.5" />
              </Link>
            ))}
          </nav>
        )}
        <div className="space-y-12">
          {sections.filter((section) => section.id === "priority" || section.items.length > 0).map((section) => (
            <PropertyGrid key={section.id} section={section} loading={loading} error={error} />
          ))}
        </div>

        <div className="mt-10 flex justify-center">
          <Link to="/properties" className="wf-btn wf-btn-primary w-full sm:w-auto sm:px-8">
            View All Properties
            <ArrowRight size={18} />
          </Link>
        </div>
      </div>
    </section>
  );
}

function PropertyGrid({ section, loading = false, error = "" }) {
  const railRef = useRef(null);
  const [canScroll, setCanScroll] = useState({ previous: false, next: false });
  const railId = `${section.id}-property-rail`;
  const eyebrowColor = section.id === "priority" || section.id === "recent" ? "text-slate-600" : "text-slate-400";

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return undefined;
    const update = () => setCanScroll({
      previous: rail.scrollLeft > 2,
      next: rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 2,
    });
    update();
    rail.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(rail);
    return () => {
      rail.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [section.items.length]);

  const scrollOneCard = (direction) => {
    const rail = railRef.current;
    if (!rail) return;
    const card = rail.querySelector("article");
    const gap = parseFloat(getComputedStyle(rail).columnGap) || 0;
    rail.scrollBy({
      left: direction * ((card?.getBoundingClientRect().width || rail.clientWidth) + gap),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };

  return (
    <section>
      <div className="mb-5 flex items-end justify-between gap-3">
        <div>
          <p className={`text-[11px] font-extrabold uppercase tracking-[0.18em] ${eyebrowColor}`}>
            {section.eyebrow}
          </p>
          <h3 className="mt-1 text-xl font-extrabold text-slate-950 sm:text-2xl">
            {section.title}
          </h3>
        </div>
      </div>

      <div className="relative">
        <div id={railId} ref={railRef} role="region" aria-label={`${section.title} property listings`} tabIndex={0} className="wf-scrollbar-none flex snap-x snap-mandatory gap-5 overflow-x-auto pb-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
        {loading && (
          <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 text-sm font-bold text-slate-500">
            Loading live properties...
          </div>
        )}
        {!loading && error && (
          <div className="w-full rounded-2xl border border-rose-100 bg-rose-50 p-6 text-sm font-bold text-rose-600">
            {error}
          </div>
        )}
        {!loading && !error && section.items.length === 0 && (
          <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 text-sm font-bold text-slate-500">
            No live properties available in this section.
          </div>
        )}
        {section.items.map((property) => (
          <PropertyCard key={property._id || property.id} property={property} />
        ))}
        </div>
        {section.items.length > 1 && <>
        <button type="button" aria-label={`Previous ${section.title}`} aria-controls={railId} onClick={() => scrollOneCard(-1)} disabled={!canScroll.previous} className="absolute left-2 top-1/2 z-20 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-slate-200 bg-white text-slate-900 shadow-lg transition hover:border-blue-400 hover:text-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-40 sm:left-3 sm:h-12 sm:w-12">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <button type="button" aria-label={`Next ${section.title}`} aria-controls={railId} onClick={() => scrollOneCard(1)} disabled={!canScroll.next} className="absolute right-2 top-1/2 z-20 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-slate-200 bg-white text-slate-900 shadow-lg transition hover:border-blue-400 hover:text-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-40 sm:right-3 sm:h-12 sm:w-12">
          <ArrowRight size={20} aria-hidden="true" />
        </button>
        </>}
      </div>
    </section>
  );
}

function PropertyCard({ property }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, isPropertySaved, toggleSavedProperty } = useAuth();
  const savedProperty = { ...property, source: "home" };
  const saved = isPropertySaved(savedProperty);

  const handleSaveClick = (event) => {
    event.preventDefault();
    event.stopPropagation();

    if (!isAuthenticated) {
      navigate("/login", {
        state: {
          redirectTo: `${location.pathname}${location.search}`,
          message: "Please login or register to save properties.",
        },
      });
      return;
    }

    toggleSavedProperty(savedProperty);
  };

  return <ListingCard property={property} saved={saved} onSave={handleSaveClick}
    className="min-w-0 shrink-0 basis-full snap-start sm:basis-[calc((100%-1.25rem)/2)] lg:basis-[calc((100%-2.5rem)/3)]" />;
}
