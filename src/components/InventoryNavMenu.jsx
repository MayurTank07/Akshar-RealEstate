import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MapPin } from "lucide-react";
import { cachedNavigationInventory, loadNavigationInventory } from "../utils/navigationInventory";
import { watchInventoryUpdates } from "../utils/inventoryRefresh";

function groups(items, field) {
  const values = new Map();
  items.forEach(item => {
    const label = String(item[field] || "").trim();
    if (!label) return;
    const key = label.toLowerCase();
    const group = values.get(key) || { label, count: 0 };
    group.count++;
    values.set(key, group);
  });
  return [...values.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export default function InventoryNavMenu({ rental, mobile, onClose }) {
  const [inventory, setInventory] = useState(() => cachedNavigationInventory() || []);
  const [status, setStatus] = useState(() => cachedNavigationInventory() ? "ready" : "loading");
  useEffect(() => {
    let alive = true;
    async function load(refresh = false) {
      try {
        const rows = await loadNavigationInventory({ refresh });
        if (alive) { setInventory(rows); setStatus("ready"); }
      } catch { if (alive && !cachedNavigationInventory()) setStatus("error"); }
    }
    load();
    const stop = watchInventoryUpdates(() => load(true));
    return () => { alive = false; stop(); };
  }, []);
  const items = inventory.filter(item => {
    if (item.deletedAt || item.visibility === "private" || ["sold", "rented", "inactive", "draft", "archived"].includes(String(item.status).toLowerCase())) return false;
    const transaction = [item.dealType, item.listingType, item.title, item.priceUnit].join(" ").replace(/pre[- ]leased/gi, "");
    return rental === /\b(rent|rental|lease|per month)\b/i.test(transaction);
  });
  const category = rental ? "Rent" : "Buy";
  const state = (extra = {}) => ({ category, type: "All", city: "All", filters: { searchType: category, activeCity: "All", activeType: "All", ...extra } });
  const featured = [...items].sort((a,b) => Number(Boolean(b.featured || b.tag === "Hot")) - Number(Boolean(a.featured || a.tag === "Hot"))).slice(0,3);
  const linkClass = "flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-blue-600";
  return <div className={mobile ? "mt-2 rounded-xl border border-slate-200 bg-white p-4" : "absolute left-1/2 top-full z-[100] max-h-[calc(100dvh-96px)] w-[min(1080px,calc(100vw-3rem))] -translate-x-1/2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-7 shadow-2xl"}>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5">
      <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">{rental ? "Find your next rental" : "Explore our properties"}</p><h2 className="mt-2 text-xl font-bold text-slate-950">{rental ? "Spaces available to rent" : "Find a place that fits your plans"}</h2></div>
      <Link to="/pricing" state={state()} onClick={onClose} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700">View all {rental ? "rentals" : "properties"}<ArrowRight size={16}/></Link>
    </div>
    {status === "loading" ? <p role="status" className="py-6 text-sm text-slate-500">Loading available properties…</p> : status === "error" ? <p role="status" className="py-6 text-sm text-slate-600">Listings are temporarily unavailable. Use “View all” to browse properties.</p> : !items.length ? <p className="py-6 text-sm text-slate-600">No {rental ? "rental" : "sale"} listings available right now. <Link to="/enquiry" onClick={onClose} className="font-semibold text-blue-700 underline">Share your requirement</Link></p> : <div className={mobile ? "space-y-6" : "grid grid-cols-[1fr_1fr_1.35fr] gap-7"}>
      <section><h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-500">By property type</h3>{groups(items,"type").map(group => <Link key={group.label} to="/pricing" state={{...state({activeType:group.label}),type:group.label}} onClick={onClose} className={linkClass}><span>{group.label}</span></Link>)}</section>
      <section><h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-500">By city</h3>{groups(items,"city").map(group => <Link key={group.label} to="/pricing" state={{...state({activeCity:group.label}),city:group.label}} onClick={onClose} className={linkClass}><span className="flex items-center gap-2"><MapPin size={14}/>{group.label}</span><span className="text-xs font-normal text-slate-500">{group.count}</span></Link>)}<Link to="/enquiry" onClick={onClose} className="mt-4 block rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">Need help choosing?<span className="block font-bold text-blue-700">Tell us what you need →</span></Link></section>
      <section className="rounded-xl bg-slate-50 p-4"><h3 className="mb-3 text-xs font-bold uppercase tracking-widest text-slate-500">{rental ? "Available rentals" : "Selected listings"}</h3>{featured.map(item => <Link key={item._id || item.slug} to={`/property/${item.slug || item._id}`} onClick={onClose} className="mb-2 flex min-h-20 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-blue-300 hover:bg-blue-50"><span className="min-w-0"><span className="block text-sm font-bold text-slate-900">{item.title}</span><span className="mt-1 block text-xs text-slate-500">{[...new Set([item.location, item.city].filter(Boolean))].join(" · ")}</span><span className="mt-1 block text-xs font-semibold text-blue-700">{item.area}</span></span><ArrowRight size={16} className="shrink-0 text-blue-600"/></Link>)}</section>
    </div>}
    <p className="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-500">{status === "ready" ? `${items.length} current ${rental ? "rental" : "sale"} listings · ` : ""}Property types and cities reflect our available listings.</p>
  </div>;
}
