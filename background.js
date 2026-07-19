// background.js
// Loads config.json (bundled inside the extension) once, caches it, and
// serves it to content scripts on request. Content scripts run in the
// page's context and can't fetch extension-bundled files directly without
// exposing them as web-accessible resources, so routing through the
// background script keeps config.json private to the extension.

let cachedConfig = null;

async function loadConfig() {
  if (cachedConfig) return cachedConfig;
  const url = browser.runtime.getURL("config.json");
  const res = await fetch(url);
  cachedConfig = await res.json();
  return cachedConfig;
}

browser.runtime.onMessage.addListener((message) => {
  if (message && message.type === "getConfig") {
    return loadConfig();
  }
});
