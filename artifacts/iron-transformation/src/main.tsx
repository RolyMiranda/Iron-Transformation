import { createRoot } from 'react-dom/client';

import App from './App';

import './index.css';
import './i18n';

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

function applyConfiguredFavicon() {
  fetch(`${BASE}/api/seo/public-settings`)
    .then((response) => (response.ok ? response.json() : null))
    .then((settings: { faviconUrl?: string } | null) => {
      if (!settings?.faviconUrl) return;
      const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
        ?? (() => {
          const link = document.createElement("link");
          link.rel = "icon";
          document.head.appendChild(link);
          return link;
        })();
      favicon.href = settings.faviconUrl.startsWith("http") || settings.faviconUrl.startsWith("data:")
        ? settings.faviconUrl
        : `${BASE}/${settings.faviconUrl.replace(/^\//, "")}`;
    })
    .catch(() => {
      // Keep the bundled favicon if the public settings endpoint is unavailable.
    });
}

applyConfiguredFavicon();

createRoot(document.getElementById('root')!).render(<App />);
