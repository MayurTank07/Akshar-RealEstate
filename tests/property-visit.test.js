import assert from "node:assert/strict";
import test from "node:test";
import { visitLink } from "../src/utils/saleInventory.js";
import { propertyVisitWhatsAppLink } from "../src/utils/whatsapp.js";

const listing = {
  title: "Plot for sale",
  location: "Viramgam",
  slug: "plot-for-sale-viramgam-viramgam-0072",
  propertyCode: "AETP-VIRA-0072",
  broker: { name: "Nilesh Parmar", whatsapp: "9000000001" },
  shareContact: { name: "Other Uploader", phone: "9000000002" },
};
const client = { customerName: "Rahul Shah", countryCode: "+91", phone: "9876543210", email: "unused@example.test" };

test("visit links open the form and the WhatsApp draft contains only the requested details", () => {
  assert.equal(visitLink(listing), "/property/plot-for-sale-viramgam-viramgam-0072#request-visit");
  const link = new URL(propertyVisitWhatsAppLink(listing, client));
  assert.equal(link.origin, "https://api.whatsapp.com");
  assert.equal(link.searchParams.get("phone"), "919000000001");
  assert.equal(link.searchParams.get("text"), [
    "Hi Nilesh,",
    "",
    "I'm *Rahul Shah*. I'd like to know more about this property.",
    "📞 +91 9876543210",
    "",
    "🏡 *Plot for Sale in Viramgam*",
    "Property ID: AETP-VIRA-0072",
    "https://www.aksharestate.in/property/plot-for-sale-viramgam-viramgam-0072",
  ].join("\n"));
});

test("only a selected site visit adds a visit request to the enquiry", () => {
  const draft = siteVisit => new URL(propertyVisitWhatsAppLink(listing, { ...client, siteVisit })).searchParams.get("text");
  assert.doesNotMatch(draft(false), /site visit/i);
  assert.equal(draft(true), draft(false).replace("\n📞", "\nI'd also like to arrange a site visit.\n📞"));
});

test("the greeting matches the recipient when a supervisor is unavailable", () => {
  const property = { ...listing, broker: { hasDirectContact: false } };
  const link = new URL(propertyVisitWhatsAppLink(property, client));
  assert.equal(link.searchParams.get("phone"), "919000000002");
  assert.match(link.searchParams.get("text"), /^Hi Other,/);
  const office = new URL(propertyVisitWhatsAppLink({ ...property, shareContact: null }, client));
  assert.match(office.searchParams.get("text"), /^Hi Akshar Estate,/);
});
