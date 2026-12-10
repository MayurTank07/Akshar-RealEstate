import { INTENT_LANDING_PAGES, getSaleLandingPage } from "../config/locationLandingPages";
import { propertyMatchesPage } from "./saleInventory";

export function hasStock(inventory, href) {
  const [, prefix, region, locality] = href.split("/");
  const page = INTENT_LANDING_PAGES.all.find(item => item.path === href)
    || (prefix === "properties-for-sale" && getSaleLandingPage(region, locality));
  return Boolean(page && inventory?.some(property => propertyMatchesPage(property, page)));
}
