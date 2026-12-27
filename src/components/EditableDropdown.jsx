import { useId, useRef, useState } from "react";
import { ChevronDown, Check } from "lucide-react";
import "./EditableDropdown.css";

export default function EditableDropdown({ label, name, options, required = false, placeholder, maxLength = 80 }) {
  const id = useId();
  const container = useRef(null);
  const input = useRef(null);
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState(false);
  const [active, setActive] = useState(-1);
  const matches = options.filter(option => !filter || option.toLowerCase().includes(value.toLowerCase()));

  function choose(option) {
    setValue(option);
    setOpen(false);
    setActive(-1);
    input.current?.focus();
  }

  return <div ref={container} className="min-w-0" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <label htmlFor={id} className="block text-sm font-semibold text-slate-700">{label}{required && <span className="text-blue-600" aria-hidden="true"> *</span>}</label>
    <div className="relative mt-2">
      <input ref={input} id={id} name={name} value={value} required={required} maxLength={maxLength}
        placeholder={placeholder} autoComplete="off" role="combobox" aria-autocomplete="list"
        aria-expanded={open} aria-controls={`${id}-options`} aria-describedby={`${id}-help`}
        aria-activedescendant={open && active >= 0 ? `${id}-option-${active}` : undefined}
        className="wf-input min-w-0 pr-12 disabled:bg-slate-50"
        onFocus={() => { setOpen(true); setFilter(false); setActive(-1); }}
        onChange={event => { setValue(event.target.value); setFilter(true); setOpen(true); setActive(-1); }}
        onKeyDown={event => {
          if (event.key === "Escape" && open) { event.preventDefault(); setOpen(false); setActive(-1); }
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            const next = event.key === "ArrowDown" ? (active + 1) % matches.length : active <= 0 ? matches.length - 1 : active - 1;
            setActive(matches.length ? next : -1);
            container.current?.querySelector(`[id="${id}-option-${next}"]`)?.scrollIntoView({ block: "nearest" });
          }
          if (event.key === "Enter" && open) {
            event.preventDefault();
            if (active >= 0 && matches[active]) choose(matches[active]);
            else setOpen(false);
          }
        }} />
      <button type="button" tabIndex={-1} aria-label={`Show ${label.toLowerCase()} options`} aria-expanded={open}
        onMouseDown={event => event.preventDefault()}
        onClick={() => { input.current?.focus(); setOpen(!open); setFilter(false); setActive(-1); }}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-slate-500 hover:text-blue-700 disabled:opacity-50">
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      <ul id={`${id}-options`} role="listbox" aria-label={`${label} suggestions`} hidden={!open}
        className="enquiry-options absolute z-30 mt-2 max-h-56 w-full rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
        {matches.map((option, index) => <li key={option} id={`${id}-option-${index}`} role="option" aria-selected={value === option}
          onMouseDown={event => event.preventDefault()} onClick={() => choose(option)}
          className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-3 text-sm ${active === index ? "bg-blue-50 text-blue-800" : "text-slate-700 hover:bg-slate-50"}`}>
          {option}{value === option && <Check size={16} aria-hidden="true" className="shrink-0 text-blue-600" />}
        </li>)}
        {!matches.length && <li role="presentation" className="px-3 py-3 text-sm text-slate-500">No matching suggestions. You can keep your own entry.</li>}
      </ul>
    </div>
    <p id={`${id}-help`} className="mt-2 text-xs font-normal leading-5 text-slate-500">Choose an option or type your own.</p>
  </div>;
}
