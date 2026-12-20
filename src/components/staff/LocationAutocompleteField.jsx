import { useEffect, useId, useMemo, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { SALE_LANDING_PAGES } from "../../config/locationLandingPages";
import { publicApi } from "../../services/api";

const mapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
const publishedLocalities = new Map(SALE_LANDING_PAGES.localities
  .filter((location) => location.verified)
  .map(({ name, city }) => [name.toLowerCase(), { name, city }]));
let placesLibrary;
let savedLocationsRequest;

function loadPlaces() {
  if (window.google?.maps?.importLibrary) return window.google.maps.importLibrary("places");
  if (!placesLibrary) {
    placesLibrary = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const cleanup = () => {
        window.clearTimeout(timeout);
        delete window.aksharPlacesReady;
      };
      const fail = () => {
        cleanup();
        script.remove();
        reject(new Error("Google Places could not load"));
      };
      const timeout = window.setTimeout(fail, 8000);
      const previousAuthFailure = window.gm_authFailure;
      window.gm_authFailure = () => {
        fail();
        if (typeof previousAuthFailure === "function") previousAuthFailure();
      };
      window.aksharPlacesReady = () => {
        cleanup();
        resolve(window.google.maps.importLibrary("places"));
      };
      script.onerror = fail;
      script.async = true;
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(mapsKey)}&v=weekly&region=IN&loading=async&callback=aksharPlacesReady`;
      document.head.appendChild(script);
    });
  }
  return placesLibrary;
}

function loadSavedLocations() {
  savedLocationsRequest ||= publicApi.locations({ mode: "suggestions" })
    .then(({ data }) => data || [])
    .catch((error) => {
      savedLocationsRequest = undefined;
      throw error;
    });
  return savedLocationsRequest;
}

function savedPlace(location) {
  return {
    area: location.name,
    city: location.city || (location.locationType === "city" ? location.name : ""),
    state: location.state || "",
    pincode: location.pinCode || "",
    address: "",
    placeId: "",
    lat: location.latitude ?? null,
    lng: location.longitude ?? null,
  };
}

function googlePlace(place, prediction) {
  const component = (type) => place.addressComponents?.find((item) => item.types.includes(type))?.longText || "";
  return {
    area: prediction.mainText?.toString() || component("sublocality_level_1") || component("neighborhood") || component("locality"),
    city: component("locality") || component("administrative_area_level_3") || component("administrative_area_level_2"),
    state: component("administrative_area_level_1"),
    pincode: component("postal_code"),
    address: place.formattedAddress || prediction.text.toString(),
    placeId: place.id || prediction.placeId,
    lat: place.location?.lat() ?? null,
    lng: place.location?.lng() ?? null,
  };
}

function editDistance(first, second) {
  let row = Array.from({ length: second.length + 1 }, (_, index) => index);
  for (const [index, letter] of [...first].entries()) {
    const next = [index + 1];
    for (let column = 1; column <= second.length; column++) {
      next.push(Math.min(next[column - 1] + 1, row[column] + 1, row[column - 1] + Number(letter !== second[column - 1])));
    }
    row = next;
  }
  return row[second.length];
}

function matchSavedLocations(locations, input) {
  const terms = input.toLowerCase().split(/[\s,]+/).filter(Boolean);
  return locations.flatMap((location) => {
    const name = location.name.toLowerCase();
    const text = [location.name, location.gujaratiName, location.city, location.pinCode].filter(Boolean).join(" ").toLowerCase();
    let score = name.startsWith(terms[0]) ? 0 : 1;
    for (const term of terms) {
      if (text.includes(term)) continue;
      if (!/^[a-z]{5,}$/.test(term)) return [];
      const limit = term.length >= 7 ? 2 : 1;
      const distance = Math.min(...name.split(/\s+/).map((word) => (
        word[0] === term[0] && Math.abs(word.length - term.length) <= limit
          ? editDistance(term, word) : Infinity
      )));
      if (distance > limit) return [];
      score += 2 + distance;
    }
    return [{ location, score }];
  }).sort((first, second) => first.score - second.score).slice(0, 6).map(({ location }) => location);
}

export default function LocationAutocompleteField({
  label, name, value, onChange, onPlaceSelect, options, required = false, placeholder = "Search location", helperText = "", error = "",
}) {
  const inputId = useId();
  const listId = `${inputId}-suggestions`;
  const session = useRef(null);
  const selectionVersion = useRef(0);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [catalog, setCatalog] = useState(null);
  const [googleUnavailable, setGoogleUnavailable] = useState(!mapsKey);
  const [googleResults, setGoogleResults] = useState(null);
  const [selectionError, setSelectionError] = useState("");
  const query = value?.trim() || "";
  const searching = open && query.length >= 2;

  useEffect(() => {
    if (!searching || catalog !== null) return undefined;
    let active = true;
    loadSavedLocations().then((locations) => {
      if (active) setCatalog(locations);
    }).catch(() => {
      if (active) setCatalog([]);
    });
    return () => { active = false; };
  }, [searching, catalog]);

  useEffect(() => {
    if (!searching || googleUnavailable) return undefined;
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const { AutocompleteSuggestion, AutocompleteSessionToken } = await loadPlaces();
        if (!active) return;
        session.current ||= new AutocompleteSessionToken();
        const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: query,
          includedRegionCodes: ["in"],
          sessionToken: session.current,
        });
        if (active) setGoogleResults({ query, predictions: suggestions.map((item) => item.placePrediction).filter(Boolean) });
      } catch {
        if (active) setGoogleUnavailable(true);
      }
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searching, query, googleUnavailable]);

  const savedResults = useMemo(() => {
    if (!searching) return [];
    const locations = new Map(publishedLocalities);
    for (const location of catalog || []) {
      const key = location.name.toLowerCase();
      locations.set(key, { ...location, city: location.city || locations.get(key)?.city });
    }
    for (const name of options || []) {
      if (name && !locations.has(name.toLowerCase())) locations.set(name.toLowerCase(), { name });
    }
    return matchSavedLocations([...locations.values()], query).map((location) => ({
      key: location._id || location.name,
      label: [...new Set([location.name, location.city].filter(Boolean))].join(", "),
      location,
    }));
  }, [searching, catalog, options, query]);
  const predictions = !googleUnavailable && googleResults?.query === query ? googleResults.predictions : [];
  const googleOptions = predictions.map((prediction) => ({
    key: prediction.placeId,
    label: prediction.text.toString(),
    prediction,
  }));
  const choices = [...savedResults, ...googleOptions];
  const expanded = searching && choices.length > 0;

  const choose = async (option) => {
    const version = ++selectionVersion.current;
    session.current = null;
    setOpen(false);
    setActiveIndex(-1);
    setSelectionError("");
    if (option.location) {
      onPlaceSelect?.(savedPlace(option.location));
      return;
    }
    try {
      const place = option.prediction.toPlace();
      await place.fetchFields({ fields: ["addressComponents", "formattedAddress", "location"] });
      if (selectionVersion.current === version) onPlaceSelect?.(googlePlace(place, option.prediction));
    } catch {
      if (selectionVersion.current === version) setSelectionError("Google could not load that place. You can enter the location manually.");
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (!expanded) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((index) => index < 0 && direction < 0 ? choices.length - 1 : (index + direction + choices.length) % choices.length);
    } else if (event.key === "Enter" && choices[activeIndex]) {
      event.preventDefault();
      choose(choices[activeIndex]);
    }
  };

  const renderOption = (option, index) => (
    <button
      key={option.key}
      id={`${listId}-${index}`}
      type="button"
      role="option"
      tabIndex={-1}
      aria-selected={index === activeIndex}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => choose(option)}
      className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-800 hover:bg-blue-50 ${index === activeIndex ? "bg-blue-50" : ""}`}
    >
      {option.label}
    </button>
  );

  return (
    <div data-field-name={name} className="relative">
      <label htmlFor={inputId} className="wf-label">{label}{required && <span className="ml-1 text-red-500">*</span>}</label>
      <div className={`flex h-12 items-center gap-2 rounded-xl border bg-white px-3 shadow-sm focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100 ${error ? "border-red-300" : "border-slate-200"}`}>
        <MapPin size={17} className="shrink-0 text-slate-400" />
        <input
          id={inputId}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-activedescendant={expanded && choices[activeIndex] ? `${listId}-${activeIndex}` : undefined}
          aria-invalid={Boolean(error)}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-slate-900 outline-none placeholder:text-slate-400"
          name={name}
          value={value || ""}
          onChange={(event) => {
            selectionVersion.current++;
            setActiveIndex(-1);
            setOpen(true);
            setSelectionError("");
            onChange(event);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            session.current = null;
            setOpen(false);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          required={required}
          placeholder={placeholder}
        />
      </div>
      {expanded && (
        <div id={listId} role="listbox" aria-label="Location suggestions" className="absolute inset-x-0 z-30 mt-1 max-h-64 overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
          {savedResults.length > 0 && (
            <div role="group" aria-label="Saved locations">
              <p aria-hidden="true" className="px-3 py-1 text-xs font-semibold text-slate-500">Saved locations</p>
              {savedResults.map(renderOption)}
            </div>
          )}
          {googleOptions.length > 0 && (
            <div role="group" aria-label="Google Maps" className={savedResults.length ? "mt-1 border-t border-slate-200 pt-1" : ""}>
              <p aria-hidden="true" translate="no" className="px-3 py-1 text-xs font-semibold text-slate-500">Google Maps</p>
              {googleOptions.map((option, index) => renderOption(option, savedResults.length + index))}
            </div>
          )}
        </div>
      )}
      {(error || selectionError || helperText) && <p className={`mt-1.5 text-xs font-semibold ${error ? "text-red-600" : "text-slate-500"}`}>{error || selectionError || helperText}</p>}
    </div>
  );
}
