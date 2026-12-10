import { Link } from "react-router-dom";

import { hasStock } from "../utils/stockLanding";

const priorityLocations = [
  ["Ahmedabad", "/properties-for-sale/ahmedabad"],
  ["Ahmedabad West", "/properties-for-sale/ahmedabad-west"],
  ["South West Ahmedabad", "/properties-for-sale/south-west-ahmedabad"],
  ["Memnagar", "/properties-for-sale/ahmedabad/memnagar"],
  ["Shela", "/properties-for-sale/ahmedabad/shela"],
  ["Viramgam", "/properties-for-sale/ahmedabad/viramgam"],
  ["Gandhinagar", "/properties-for-sale/gandhinagar"],
  ["Kudasan", "/properties-for-sale/gandhinagar/kudasan"],
  ["Palaj", "/properties-for-sale/gandhinagar/palaj"],
  ["Dhanap", "/properties-for-sale/gandhinagar/dhanap"],
];

const prioritySearches = [
  ["Agricultural land in Gandhinagar", "/agricultural-land-for-sale/gandhinagar"],
  ["Agricultural land in Viramgam", "/agricultural-land-for-sale/viramgam"],
  ["Agricultural land in Dashela", "/agricultural-land-for-sale/dashela"],
  ["Agricultural land in Jhakhora", "/agricultural-land-for-sale/jhakhora"],
  ["Agricultural land in Dhanap", "/agricultural-land-for-sale/dhanap"],
  ["Plots in Ahmedabad", "/plots-for-sale/ahmedabad"],
  ["Plots in Gandhinagar", "/plots-for-sale/gandhinagar"],
  ["Plots in Viramgam", "/plots-for-sale/viramgam"],
  ["Plots in Palaj", "/plots-for-sale/palaj"],
  ["4 BHK apartments in Palaj", "/properties-for-sale/gandhinagar/palaj/4-bhk"],
  ["Flats in Ahmedabad", "/flats-for-sale/ahmedabad"],
  ["Flats in Gandhinagar", "/flats-for-sale/gandhinagar"],
  ["2 BHK flats in Gandhinagar", "/2-bhk-flats-for-sale/gandhinagar"],
];

export default function PriorityLocationLinks({ inventory }) {
  if (!inventory?.length) return null;
  const locations = priorityLocations.filter(([, href]) => hasStock(inventory, href));
  const searches = prioritySearches.filter(([, href]) => hasStock(inventory, href));
  const mainLocations = locations.filter(([, href]) => [
    "/properties-for-sale/ahmedabad", "/properties-for-sale/gandhinagar",
    "/properties-for-sale/gandhinagar/palaj", "/properties-for-sale/gandhinagar/dhanap",
  ].includes(href));
  const mainSearches = searches.filter(([, href]) => [
    "/agricultural-land-for-sale/gandhinagar", "/agricultural-land-for-sale/viramgam",
    "/plots-for-sale/palaj", "/2-bhk-flats-for-sale/gandhinagar",
  ].includes(href));
  const moreLocations = locations.filter(([, href]) => !mainLocations.some(([, mainHref]) => mainHref === href));
  const moreSearches = searches.filter(([, href]) => !mainSearches.some(([, mainHref]) => mainHref === href));
  const linkClass = "rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition hover:border-blue-300 hover:text-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";
  return (
    <section className="bg-slate-50 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em] text-blue-600">Browse by place</p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">Explore available areas</h2>
          </div>
          <Link to="/properties" className="text-sm font-bold text-blue-700 transition hover:text-blue-900">
            All Akshar Estate properties
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {mainLocations.map(([name, href]) => (
            <Link
              key={name}
              to={href}
              className={linkClass}
            >
              Properties for sale in {name}
            </Link>
          ))}
        </div>
        <h3 className="mb-4 mt-8 text-lg font-bold text-slate-950">Browse by property type</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {mainSearches.map(([name, href]) => (
            <Link key={href} to={href} className={linkClass}>
              {name}
            </Link>
          ))}
        </div>
        {(moreLocations.length > 0 || moreSearches.length > 0) && (
          <details className="mt-7 rounded-xl border border-slate-200 bg-white p-4">
            <summary className="cursor-pointer text-sm font-bold text-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">More locations and property searches</summary>
            {moreLocations.length > 0 && <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {moreLocations.map(([name, href]) => <Link key={href} to={href} className={linkClass}>Properties for sale in {name}</Link>)}
            </div>}
            {moreSearches.length > 0 && <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {moreSearches.map(([name, href]) => <Link key={href} to={href} className={linkClass}>{name}</Link>)}
            </div>}
          </details>
        )}
      </div>
    </section>
  );
}
