export const campaignKeys = new Set(["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid", "ref", "source", "supervisor", "supervisorId"]);
export function campaignSuffix(url) {
  const query = new URLSearchParams([...url.searchParams].filter(([key]) => campaignKeys.has(key))).toString();
  return query ? `?${query}` : "";
}
