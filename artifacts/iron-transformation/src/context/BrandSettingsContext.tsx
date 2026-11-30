import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

export type PublicBrandSettings = {
  siteName: string;
  publicLogoUrl: string;
  adminLogoUrl: string;
  faviconUrl: string;
};

const DEFAULT_SETTINGS: PublicBrandSettings = {
  siteName: "Iron Transformation",
  publicLogoUrl: "/logo.png",
  adminLogoUrl: "/logo.png",
  faviconUrl: "/favicon.svg",
};

const BrandSettingsContext = createContext<PublicBrandSettings>(DEFAULT_SETTINGS);

export function resolveBrandAssetUrl(rawUrl?: string | null): string {
  if (!rawUrl) return "";
  if (
    rawUrl.startsWith("http://") ||
    rawUrl.startsWith("https://") ||
    rawUrl.startsWith("data:")
  ) {
    return rawUrl;
  }
  if (BASE && (rawUrl === BASE || rawUrl.startsWith(`${BASE}/`))) return rawUrl;
  return `${BASE}/${rawUrl.replace(/^\//, "")}`;
}

function normalizeSettings(input?: Partial<PublicBrandSettings> | null): PublicBrandSettings {
  return {
    siteName: input?.siteName || DEFAULT_SETTINGS.siteName,
    publicLogoUrl: input?.publicLogoUrl || DEFAULT_SETTINGS.publicLogoUrl,
    adminLogoUrl: input?.adminLogoUrl || DEFAULT_SETTINGS.adminLogoUrl,
    faviconUrl: input?.faviconUrl || DEFAULT_SETTINGS.faviconUrl,
  };
}

export function BrandSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  useEffect(() => {
    let cancelled = false;
    fetch(`${BASE}/api/seo/public-settings`)
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: Partial<PublicBrandSettings> | null) => {
        if (!cancelled && payload) setSettings(normalizeSettings(payload));
      })
      .catch(() => {
        // Bundled defaults keep the site usable when public settings are unavailable.
      });

    const handleUpdate = (event: Event) => {
      const detail = (event as CustomEvent<Partial<PublicBrandSettings>>).detail;
      if (detail) setSettings(normalizeSettings(detail));
    };
    window.addEventListener("it-brand-settings-updated", handleUpdate);
    return () => {
      cancelled = true;
      window.removeEventListener("it-brand-settings-updated", handleUpdate);
    };
  }, []);

  return (
    <BrandSettingsContext.Provider value={settings}>
      {children}
    </BrandSettingsContext.Provider>
  );
}

export function useBrandSettings() {
  return useContext(BrandSettingsContext);
}