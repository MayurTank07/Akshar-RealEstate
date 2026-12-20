import assert from "node:assert/strict";
import test from "node:test";
import { publicGoogleMapsEmbedUrl, publicMapLabel, publicPropertyMap } from "../src/utils/googleMaps.js";

test("a custom building name stays in the label and never becomes a Google search", () => {
  const property = {
    location: "ABC Blg, Gandhinagar",
    city: "Gandhinagar",
    map: { area: "ABC Blg", city: "Gandhinagar", address: "ABC Blg, Gandhinagar, India" },
  };
  const map = publicPropertyMap(property);
  assert.equal(map.city, "Gandhinagar");
  assert.equal(new URL(publicGoogleMapsEmbedUrl(map)).searchParams.get("q"), "Gandhinagar, Gujarat, India");
  assert.equal(publicMapLabel(property), "ABC Blg, Gandhinagar");
});

test("a saved pin in India is used directly instead of the typed area", () => {
  const map = publicPropertyMap({ location: "Viramgam", city: "Gandhinagar", latitude: 23.19, longitude: 72.61 });
  assert.equal(map.city, "");
  assert.equal(new URL(publicGoogleMapsEmbedUrl(map)).searchParams.get("q"), "23.19,72.61");
});

test("a recognized town typed as the area takes precedence over the broader city", () => {
  for (const location of ["Viramgam", " Vigagam ", "Viramgam, Ahmedabad"]) {
    const map = publicPropertyMap({ location, city: "Ahmedabad" });
    assert.equal(map.city, "Viramgam");
    assert.equal(new URL(publicGoogleMapsEmbedUrl(map)).searchParams.get("q"), "Viramgam, Gujarat, India");
  }
  assert.equal(publicPropertyMap({ location: "Gandhinagar" }).city, "Gandhinagar");
});

test("a known city in a manual address can be used when the city field is empty", () => {
  assert.equal(publicPropertyMap({ location: "ABC Blg, Gandhinagar, India" }).city, "Gandhinagar");
});

test("partial or overseas pins fall back to the city map, and unrecognized cities do not get guessed", () => {
  const cityMap = publicPropertyMap({ city: "Gandhinagar", latitude: 12, longitude: 11 });
  assert.equal(cityMap.city, "Gandhinagar");
  const partialPin = publicPropertyMap({ city: "Gandhinagar", latitude: 23.19, longitude: 72.61, map: { latitude: 23.22 } });
  assert.equal(partialPin.city, "Gandhinagar");
  assert.equal(publicGoogleMapsEmbedUrl(publicPropertyMap({ city: "Unknown Demo City", location: "ABC" })), "");
});
