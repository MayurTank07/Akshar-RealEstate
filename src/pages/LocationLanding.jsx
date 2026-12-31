import { Link, Navigate, useParams } from "react-router-dom";
import { useEffect } from "react";
import Hero from "../compswest/Hero";
import Breadcrumbs from "../components/Breadcrumbs";
import Footer from "../components/Footer";
import { getBhkIntentPage, getPropertyTypeIntentPage, getSaleLandingPage, landingStateForPage } from "../config/locationLandingPages";
import { seoGuidesForPath } from "../config/seoGuides";
import { formatMetaDescription } from "../utils/metaDescription";

export default function LocationLanding({ typePrefix = "" }) {
  const { region, locality, intent, typeLocation } = useParams();
  const page = typePrefix
    ? getPropertyTypeIntentPage(typePrefix, typeLocation)
    : intent
      ? getBhkIntentPage(region, locality, intent)
      : getSaleLandingPage(region, locality);
  useEffect(() => {
    if (!page) return undefined;
    const previousTitle = document.title;
    const canonical = `https://www.aksharestate.in${page.path}`;
    const serverDescription = document.querySelector("link[rel='canonical']")?.href === canonical
      ? document.querySelector("meta[name='description']")?.content
      : "";
    const description = formatMetaDescription(
      serverDescription || page.metaDescription || page.intro,
      `${page.h1}. Compare listings and visit details.`
    );
    const updates = [
      ["meta[name='description']", "content", description],
      ["link[rel='canonical']", "href", canonical],
      ["meta[property='og:title']", "content", page.title],
      ["meta[property='og:description']", "content", description],
      ["meta[property='og:url']", "content", canonical],
      ["meta[name='twitter:description']", "content", description],
    ];
    const restore = updates.map(([selector, attribute, value]) => {
      const existing = document.querySelector(selector);
      const element = existing || document.createElement(selector.startsWith("link") ? "link" : "meta");
      if (!existing) {
        if (selector.startsWith("link")) element.rel = "canonical";
        else if (selector.includes("property=")) element.setAttribute("property", selector.match(/property='([^']+)'/)?.[1] || "");
        else element.setAttribute("name", selector.match(/name='([^']+)'/)?.[1] || "");
        document.head.appendChild(element);
      }
      const previous = element.getAttribute(attribute);
      element.setAttribute(attribute, value);
      return () => {
        if (!existing) element.remove();
        else if (previous === null) element.removeAttribute(attribute);
        else element.setAttribute(attribute, previous);
      };
    });
    document.title = page.title;
    return () => {
      restore.forEach((undo) => undo());
      document.title = previousTitle;
    };
  }, [page]);
  if (!page) return <Navigate to="/properties" replace />;
  const state = landingStateForPage(page);
  const intro = (
    <div className="hidden lg:block mx-auto max-w-7xl px-4 pt-7 sm:px-6 lg:px-8">
      <Breadcrumbs items={[
        { label: "Home", href: "/" },
        { label: "Properties", href: "/properties" },
        page.regionName && { label: page.regionName, href: `/properties-for-sale/${page.regionSlug}` },
        { label: page.name },
      ]} />
    </div>
  );

  return (
    <div>
      <Hero key={page.path} category={state.category} type={state.type} city={state.city} filters={state.filters} pageTitle={page.h1} intentPage={page} intro={intro} />
      <section className="mx-auto max-w-7xl px-4 py-8 text-slate-700 sm:px-6 lg:px-8" aria-label="Local property guidance">
        <h2 className="text-2xl font-bold text-slate-950">About {page.name}</h2>
        <p className="mt-3 max-w-4xl leading-7">{page.intro}</p>
        {page.connectivity && <p className="mt-3 max-w-4xl leading-7">{page.connectivity}</p>}
        <p className="mt-4 max-w-4xl leading-7">{page.quickAnswer || "Confirm the latest availability, asking price, title documents, permitted use and site access with Akshar Estate before arranging a visit."}</p>
      </section>
      {seoGuidesForPath(page.path).length > 0 && <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"><h2 className="text-2xl font-bold text-slate-950">Buyer guides for this area</h2><div className="mt-4 flex flex-wrap gap-3">{seoGuidesForPath(page.path).map((guide) => <Link key={guide.slug} to={`/blog/${guide.slug}`} className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 font-semibold text-blue-700 hover:bg-blue-100">{guide.title}</Link>)}</div></section>}
      <nav aria-label="Related property searches" className="mx-auto flex max-w-7xl flex-wrap gap-x-5 gap-y-2 px-4 py-8 text-sm font-semibold text-blue-700 sm:px-6 lg:px-8">
        <Link to="/agricultural-land-for-sale/gandhinagar">Agricultural land in Gandhinagar</Link>
        <Link to="/agricultural-land-for-sale/viramgam">Agricultural land in Viramgam</Link>
        <Link to="/agricultural-land-for-sale/dashela">Agricultural land in Dashela</Link>
        <Link to="/agricultural-land-for-sale/jhakhora">Agricultural land in Jhakhora</Link>
        <Link to="/agricultural-land-for-sale/dhanap">Agricultural land in Dhanap</Link>
        <Link to="/plots-for-sale/ahmedabad">Plots in Ahmedabad</Link>
        <Link to="/plots-for-sale/viramgam">Plots in Viramgam</Link>
        <Link to="/plots-for-sale/palaj">Plots in Palaj</Link>
        <Link to="/flats-for-sale/ahmedabad">Flats in Ahmedabad</Link>
        <Link to="/2-bhk-flats-for-sale/gandhinagar">2 BHK flats in Gandhinagar</Link>
        <Link to="/properties-for-sale/gandhinagar/palaj/4-bhk">4 BHK apartments in Palaj</Link>
      </nav>
      <Footer />
    </div>
  );
}
