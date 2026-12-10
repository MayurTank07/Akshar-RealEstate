import { Link } from "react-router-dom";

export default function Breadcrumbs({ items = [], className = "", variant = "light" }) {
  const crumbs = items.filter(Boolean);
  if (!crumbs.length) return null;
  const dark = variant === "dark";

  return (
    <nav aria-label="Breadcrumb" className={`text-sm font-semibold ${dark ? "text-blue-100" : "text-slate-500"} ${className}`}>
      <ol className="flex flex-wrap items-center gap-2">
        {crumbs.map((item, index) => (
          <li key={`${item.href || item.label}-${index}`} className="flex items-center gap-2">
            {index > 0 && <span className={dark ? "text-blue-200/70" : "text-slate-300"}>/</span>}
            {item.href && index < crumbs.length - 1 ? (
              <Link to={item.href} className={dark ? "text-blue-100 transition hover:text-white hover:underline" : "text-slate-600 transition hover:text-blue-700"}>
                {item.label}
              </Link>
            ) : (
              <span className={dark ? "text-white" : "text-slate-900"}>{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
