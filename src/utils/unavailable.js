export function unavailable(res) {
  res.statusCode = 503;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Retry-After", "60");
  res.end("Property information is temporarily unavailable. Please try again shortly.");
}
