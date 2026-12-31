const DESCRIPTION_LIMIT = 160;
const sentenceSegmenter = new Intl.Segmenter("en", { granularity: "sentence" });

function normalizeDescription(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

export function formatMetaDescription(value, fallback = "") {
  const description = normalizeDescription(value);
  const shortDescription = normalizeDescription(fallback);
  if (!description) return shortDescription ? formatMetaDescription(shortDescription) : "";
  if (description.length < DESCRIPTION_LIMIT ||
      (description.length === DESCRIPTION_LIMIT && /[.!?]$/.test(description))) return description;

  let complete = "";
  for (const { segment } of sentenceSegmenter.segment(description)) {
    const next = (complete + segment).trimEnd();
    if (next.length > DESCRIPTION_LIMIT || !/[.!?](?:["”’)])?$/.test(next)) break;
    complete = next + " ";
  }
  if (complete.trim().length >= 50) return complete.trim();
  if (shortDescription && shortDescription.length <= DESCRIPTION_LIMIT) return shortDescription;

  const end = description.lastIndexOf(" ", DESCRIPTION_LIMIT - 1);
  return end > 0 ? `${description.slice(0, end).replace(/[,;:/-]+$/, "")}…` : "";
}
