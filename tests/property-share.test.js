import assert from "node:assert/strict";
import test from "node:test";
import { generateWhatsAppShareLink, prepareListingPhoto, preparePropertySharePhoto, propertyWhatsAppShareMessage } from "../src/utils/whatsapp.js";

test("property sharing formats listing details and uses the uploader instead of the assigned broker", () => {
  const url = "https://www.aksharestate.in/property/fixture-plot";
  const message = propertyWhatsAppShareMessage({
    title: "Residencial Plot Sale",
    location: "Ahmedabad",
    city: "Ahmedabad",
    area: "1310 sq-yard",
    priceAmount: 44_000_000,
    propertyCode: "AETP-AHMD-0073",
    features: ["Corner Property", "Gated Community", "Main Road Touch", "Road Facing", "Ready Possession"],
    amenities: ["road facing"],
    broker: { name: "Assigned Broker", phone: "9000000002" },
    shareContact: { name: "Property Uploader", phone: "9000000001" },
  }, { url });

  assert.equal(message, [
    "Dear Sir/Ma'am,",
    "",
    "📍 *Residential Corner Plot for Sale in Ahmedabad*",
    "*1,310 sq yd · ₹4.4 Cr*",
    "Property ID AETP-AHMD-0073",
    "",
    "*Key Highlights*",
    "✓ Corner plot in a gated community",
    "✓ Main-road access · Road-facing plot",
    "✓ Ready for possession",
    "",
    "*View photos and property details*",
    url,
    "",
    "*For price discussion or to arrange a site visit*",
    "Call or WhatsApp *Property Uploader* at *9000000001*",
    "",
    "Akshar Estate · The Property HUB",
  ].join("\n"));
  assert.equal(new URL(generateWhatsAppShareLink(message)).searchParams.get("text"), message);
});

test("uses another photo from the same listing if the selected photo is missing", async (t) => {
  const missing = "https://example.test/missing.jpg";
  const gallery = "https://example.test/gallery.jpg";
  const fetchPhoto = t.mock.method(globalThis, "fetch", async (url) => url === missing
    ? new Response(null, { status: 404 })
    : new Response("photo", { headers: { "Content-Type": "image/jpeg" } }));
  const file = await prepareListingPhoto([missing, missing, gallery], "Plot");
  assert.equal(file.type, "image/jpeg");
  assert.deepEqual(fetchPhoto.mock.calls.map(call => call.arguments[0]), [missing, gallery]);
});

test("older listings do not invent highlights or substitute the assigned broker for a missing uploader", () => {
  const message = propertyWhatsAppShareMessage({
    title: "Office for Rent in Surat",
    city: "Surat",
    broker: { name: "Assigned Broker", phone: "9000000002" },
  });
  assert.match(message, /Office for Rent in Surat\*\n\*Price on request\*/);
  assert.match(message, /Use the property link to get in touch\./);
  assert.doesNotMatch(message, /Key Highlights|Verified Listing|Assigned Broker|9000000002/);
  assert.ok(message.endsWith("Akshar Estate · The Property HUB"));
});

test("prepares the selected Cloudinary photo as a JPEG for the native share sheet", async (t) => {
  const controller = new AbortController();
  const original = "https://res.cloudinary.com/fixture/image/upload/f_auto,q_auto/v1/properties/second-photo";
  const bytes = Uint8Array.of(255, 216, 255, 217);
  const fetchPhoto = t.mock.method(globalThis, "fetch", async () => new Response(bytes, {
    headers: { "Content-Type": "image/jpeg" },
  }));

  const file = await preparePropertySharePhoto(original, "Ahmedabad Corner Plot", controller.signal);

  assert.deepEqual(fetchPhoto.mock.calls[0].arguments, [
    "https://res.cloudinary.com/fixture/image/upload/f_jpg,q_auto,w_1600,c_limit/v1/properties/second-photo",
    { mode: "cors", signal: controller.signal },
  ]);
  assert.equal(file.name, "ahmedabad-corner-plot-akshar-estate.jpg");
  assert.equal(file.type, "image/jpeg");
  assert.deepEqual(new Uint8Array(await file.arrayBuffer()), bytes);
});

test("keeps the actual format for non-Cloudinary photos and rejects unsuccessful responses", async (t) => {
  const image = "https://example.test/plot.png";
  const responses = [
    new Response("photo", { headers: { "Content-Type": "image/png" } }),
    new Response(null, { status: 404 }),
  ];
  t.mock.method(globalThis, "fetch", async () => responses.shift());

  const file = await preparePropertySharePhoto(image, "Plot");
  assert.equal(file.name, "plot-akshar-estate.png");
  assert.equal(file.type, "image/png");
  assert.equal(await preparePropertySharePhoto(image, "Plot"), null);
});
