import { createRoot } from 'react-dom/client';

import App from './App';

import './index.css';
import './i18n';

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE || "/"}` }).catch(() => {
    // Push remains an optional enhancement; a registration failure must not
    // prevent the public site or the authenticated panel from rendering.
  });
}

function applyFaviconUrl(rawUrl?: string | null) {
  const managedLinks = document.querySelectorAll<HTMLLinkElement>('link[data-managed-favicon="true"]');
  if (!rawUrl) {
    managedLinks.forEach((link) => link.remove());
    return;
  }

  const configuredUrl = rawUrl.startsWith("http") || rawUrl.startsWith("data:")
    ? rawUrl
    : `${BASE}/${rawUrl.replace(/^\//, "")}`;

  const upsertLink = (rel: string, attributes: Record<string, string>) => {
    const selector = `link[rel="${rel}"][data-managed-favicon="true"]`;
    const link = document.querySelector<HTMLLinkElement>(selector) ?? document.createElement("link");
    link.rel = rel;
    link.dataset.managedFavicon = "true";
    for (const [key, value] of Object.entries(attributes)) link.setAttribute(key, value);
    if (!link.parentNode) document.head.appendChild(link);
  };

  // One normalized 512px PNG is intentionally reused here. Browsers resize
  // it for tabs and the same high-resolution source is ideal for iOS/Android
  // shortcuts without maintaining several independently uploaded files.
  upsertLink("icon", { href: configuredUrl, type: "image/png", sizes: "512x512" });
  upsertLink("apple-touch-icon", { href: configuredUrl, sizes: "180x180" });
}

function applyConfiguredFavicon() {
  fetch(`${BASE}/api/seo/public-settings`)
    .then((response) => (response.ok ? response.json() : null))
    .then((settings: { faviconUrl?: string } | null) => applyFaviconUrl(settings?.faviconUrl))
    .catch(() => {
      // Keep the bundled favicon if the public settings endpoint is unavailable.
    });
}

applyConfiguredFavicon();
window.addEventListener("it-favicon-updated", (event) => {
  applyFaviconUrl((event as CustomEvent<{ faviconUrl?: string | null }>).detail?.faviconUrl);
});
window.addEventListener("it-brand-settings-updated", (event) => {
  applyFaviconUrl((event as CustomEvent<{ faviconUrl?: string | null }>).detail?.faviconUrl);
});

createRoot(document.getElementById('root')!).render(<App />);

// Keep the first-paint cover in place until React has had a frame to mount
// its branded loader. This prevents stale HTML or a slow bundle from exposing
// an intermediate page during startup.
const initialLoadCover = document.getElementById("initial-load-cover");
requestAnimationFrame(() => initialLoadCover?.remove());
