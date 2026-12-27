// Poll the public feed so listings published from any staff device appear here.
export function watchInventoryUpdates(refresh, browser = window, page = document) {
  const update = () => {
    if (!page.hidden && browser.navigator.onLine !== false) refresh();
  };
  const timer = browser.setInterval(update, 15_000);
  page.addEventListener("visibilitychange", update);
  browser.addEventListener("focus", update);
  browser.addEventListener("online", update);
  return () => {
    browser.clearInterval(timer);
    page.removeEventListener("visibilitychange", update);
    browser.removeEventListener("focus", update);
    browser.removeEventListener("online", update);
  };
}
