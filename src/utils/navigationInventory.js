import { publicApi } from "../services/api";
import { readInventory } from "./saleInventory";
import { normalizeProperty } from "./propertyData";

let cached = null;
let loadedAt = 0;
let pending = null;
const CACHE_MS = 30_000;

export function cachedNavigationInventory() {
  return cached;
}

// Share the request and last good result between Buyers, Rentals and navbar mounts.
export function loadNavigationInventory({ refresh = false } = {}) {
  if (pending) return pending;
  if (!refresh && cached && Date.now() - loadedAt < CACHE_MS) return Promise.resolve(cached);
  pending = readInventory(page => publicApi.properties({ limit: 100, page, sort: "createdAt", order: "desc" }, { cache: "no-store" }))
    .then(rows => {
      cached = rows.map(item => normalizeProperty(item, "navigation"));
      loadedAt = Date.now();
      return cached;
    }).finally(() => { pending = null; });
  return pending;
}
