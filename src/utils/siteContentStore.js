// One shared request/timer for every useSiteContent consumer on the page.
export function createSiteContentStore({ load, defaults, browser, page }) {
  const initial = { ...defaults, isLoaded: false };
  let snapshot = initial;
  let pending;
  let timer;
  const listeners = new Set();
  const publish = value => { snapshot = value; listeners.forEach(listener => listener()); };
  const refresh = (afterCurrent = false) => {
    if (pending) return afterCurrent ? pending.then(() => refresh()) : pending;
    pending = Promise.resolve().then(load).then(value => {
      publish({ ...value, isLoaded: true });
    }).catch(() => {
      if (!snapshot.isLoaded) publish({ ...snapshot, isLoaded: true });
    }).finally(() => { pending = null; });
    return pending;
  };
  const update = () => { if (!page?.hidden && browser?.navigator.onLine !== false) void refresh(); };
  const storage = event => { if (event.key === "akshar:content-updated") update(); };
  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => initial,
    refresh,
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1 && browser) {
        timer = browser.setInterval(update, 15_000);
        browser.addEventListener("focus", update);
        browser.addEventListener("online", update);
        browser.addEventListener("storage", storage);
        page.addEventListener("visibilitychange", update);
        update();
      }
      return () => {
        listeners.delete(listener);
        if (!listeners.size && browser) {
          browser.clearInterval(timer);
          browser.removeEventListener("focus", update);
          browser.removeEventListener("online", update);
          browser.removeEventListener("storage", storage);
          page.removeEventListener("visibilitychange", update);
        }
      };
    },
    notifySaved() {
      try { browser?.localStorage.setItem("akshar:content-updated", `${Date.now()}-${Math.random()}`); } catch { /* Polling still works when storage is unavailable. */ }
      return refresh(true);
    },
  };
}
