import { useEffect } from "react";
import { SERVICE_AREA_SUMMARY_EN } from "@workspace/service-area";

interface SEOOptions {
  title?: string;
  description?: string;
  canonical?: string;
  image?: string;
  noindex?: boolean;
  /** Optional explicit catalog slug. Defaults to the current browser route. */
  seoSlug?: string;
  /** Keyword language used by localized service and city pages. */
  language?: "en" | "es";
  /** Coming-soon products remain discoverable, but must not advertise an Offer. */
  isUpcoming?: boolean;
}

function stripProductOffers(markup: string): string {
  try {
    const parsed: unknown = JSON.parse(markup);
    const strip = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(strip);
      if (!value || typeof value !== "object") return value;
      const next = Object.fromEntries(Object.entries(value).map(([key, child]) => [key, strip(child)]));
      if (next["@type"] === "Product") delete next.offers;
      return next;
    };
    const sanitized = JSON.stringify(strip(parsed));
    return sanitized ?? markup;
  } catch {
    return markup;
  }
}

/**
 * Sets page-specific <title> and <meta name="description"> on mount.
 * Restores the default on unmount so navigating back to home is clean.
 */
export function useSEO({ title, description, canonical, image, noindex = false, seoSlug, language, isUpcoming = false }: SEOOptions) {
  const publicSiteUrl = "https://irontransformation.com";
  const absoluteAssetUrl = (value: string) => {
    if (/^(?:https?:|data:)/i.test(value)) return value;
    if (value.startsWith("objects/")) return `${publicSiteUrl}/api/storage/${value}`;
    if (value.startsWith("images/")) return `${publicSiteUrl}/${value}`;
    return `${publicSiteUrl}/${value.replace(/^\/+/, "")}`;
  };
  const defaultTitle =
    "Iron Transformation | Custom Iron Railings, Gates & Doors – Clearwater, FL";
  const defaultDesc =
    `Clearwater-based custom iron fabrication. ${SERVICE_AREA_SUMMARY_EN} CNC-cut and hand-finished railings, security gates, iron entry doors, fences and architectural metalwork. Free estimates.`;

  useEffect(() => {
    const fallbackFullTitle = title
      ? `${title} | Iron Transformation – Clearwater, FL`
      : defaultTitle;
    const fallbackDescription = description ?? defaultDesc;

    document.title = fallbackFullTitle;

    // The favicon is managed from Admin > SEO. Keep the bundled icon as a
    // safe fallback while the public settings request is loading.
    fetch(`${import.meta.env.BASE_URL.replace(/\/$/, "")}/api/seo/public-settings`)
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
        const configuredUrl = settings.faviconUrl;
        favicon.href = configuredUrl.startsWith("http") || configuredUrl.startsWith("data:")
          ? configuredUrl
          : `${import.meta.env.BASE_URL.replace(/\/$/, "")}/${configuredUrl.replace(/^\//, "")}`;
      })
      .catch(() => {
        // Keep the bundled favicon if the API is temporarily unavailable.
      });

    let metaDesc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement("meta");
      metaDesc.name = "description";
      document.head.appendChild(metaDesc);
    }
    metaDesc.content = fallbackDescription;

    let ogTitle = document.querySelector<HTMLMetaElement>('meta[property="og:title"]');
    if (!ogTitle) {
      ogTitle = document.createElement("meta");
      ogTitle.setAttribute("property", "og:title");
      document.head.appendChild(ogTitle);
    }
    ogTitle.content = fallbackFullTitle;

    let ogDescription = document.querySelector<HTMLMetaElement>('meta[property="og:description"]');
    if (!ogDescription) {
      ogDescription = document.createElement("meta");
      ogDescription.setAttribute("property", "og:description");
      document.head.appendChild(ogDescription);
    }
    ogDescription.content = fallbackDescription;

    let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement("meta");
      ogUrl.setAttribute("property", "og:url");
      document.head.appendChild(ogUrl);
    }
    ogUrl.content = canonical ?? window.location.href;

    if (image) {
      let ogImage = document.querySelector<HTMLMetaElement>('meta[property="og:image"]');
      if (!ogImage) {
        ogImage = document.createElement("meta");
        ogImage.setAttribute("property", "og:image");
        document.head.appendChild(ogImage);
      }
      ogImage.content = absoluteAssetUrl(image);
    }

    // Canonical
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) {
      if (!link) {
        link = document.createElement("link");
        link.rel = "canonical";
        document.head.appendChild(link);
      }
      link.href = canonical;
    }

    // Robots
    let metaRobots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (noindex) {
      if (!metaRobots) {
        metaRobots = document.createElement("meta");
        metaRobots.name = "robots";
        document.head.appendChild(metaRobots);
      }
      metaRobots.content = "noindex, nofollow";
    }

    const pathname = window.location.pathname.replace(/^\/+|\/+$/g, "");
    const inferredSlug = seoSlug
      ?? (pathname === "" ? "home"
        : pathname.startsWith("review/") ? "review/:token"
        : pathname);
    let cancelled = false;
    let managedSchema: HTMLScriptElement | null = document.querySelector<HTMLScriptElement>(
      'script[data-seo-schema="managed"]',
    );
    if (isUpcoming && managedSchema?.textContent) {
      managedSchema.textContent = stripProductOffers(managedSchema.textContent);
    }
    const sharedImage = new URLSearchParams(window.location.search).get("share-image");
    const metadataUrl = new URL(`${import.meta.env.BASE_URL.replace(/\/$/, "")}/api/seo/page-metadata`, window.location.origin);
    metadataUrl.searchParams.set("slug", inferredSlug);
    if (language) metadataUrl.searchParams.set("language", language);
    if (sharedImage) metadataUrl.searchParams.set("share-image", sharedImage);
    fetch(metadataUrl.toString())
      .then((response) => (response.ok ? response.json() : null))
      .then((metadata: {
        metaTitle?: string | null;
        metaDescription?: string | null;
        ogTitle?: string | null;
        ogDescription?: string | null;
        ogImage?: string | null;
         ogUrl?: string | null;
        keywords?: string | null;
        canonical?: string | null;
        robotsDirective?: string | null;
        schemaMarkup?: string | null;
      } | null) => {
        if (cancelled || !metadata) return;
        document.title = metadata.metaTitle || fallbackFullTitle;
        if (metaDesc) metaDesc.content = metadata.metaDescription || fallbackDescription;
        if (ogTitle) ogTitle.content = metadata.ogTitle || document.title;
        if (ogDescription) ogDescription.content = metadata.ogDescription || metaDesc?.content || fallbackDescription;
        if (metadata.keywords) {
          let keywordsMeta = document.querySelector<HTMLMetaElement>('meta[name="keywords"]');
          if (!keywordsMeta) {
            keywordsMeta = document.createElement("meta");
            keywordsMeta.name = "keywords";
            document.head.appendChild(keywordsMeta);
          }
          keywordsMeta.content = metadata.keywords;
        }
        if (metadata.ogImage) {
          let ogImage = document.querySelector<HTMLMetaElement>('meta[property="og:image"]');
          if (!ogImage) {
            ogImage = document.createElement("meta");
            ogImage.setAttribute("property", "og:image");
            document.head.appendChild(ogImage);
          }
          ogImage.content = metadata.ogImage;
        }
        if (metadata.canonical) {
          let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
          if (!canonicalLink) {
            canonicalLink = document.createElement("link");
            canonicalLink.rel = "canonical";
            document.head.appendChild(canonicalLink);
          }
          canonicalLink.href = metadata.canonical;
           if (ogUrl) ogUrl.content = metadata.ogUrl || metadata.canonical;
         } else if (metadata.ogUrl && ogUrl) {
           ogUrl.content = metadata.ogUrl;
        }
        if (metadata.robotsDirective) {
          let managedRobots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
          if (!managedRobots) {
            managedRobots = document.createElement("meta");
            managedRobots.name = "robots";
            document.head.appendChild(managedRobots);
          }
          managedRobots.content = metadata.robotsDirective;
        }
        if (metadata.schemaMarkup) {
          let schema = managedSchema;
          if (!schema) {
            schema = document.createElement("script");
            schema.type = "application/ld+json";
            schema.dataset.seoSchema = "managed";
            document.head.appendChild(schema);
            managedSchema = schema;
          }
           const cleanMarkup = metadata.schemaMarkup.replace(/<script[^>]*>|<\/script>/gi, "").trim();
           schema.textContent = isUpcoming ? stripProductOffers(cleanMarkup) : cleanMarkup;
        } else {
          managedSchema?.remove();
          managedSchema = null;
        }
      })
      .catch(() => {
        // Page-specific fallback metadata remains active when the API is unavailable.
      });

    return () => {
      cancelled = true;
      managedSchema?.remove();
      document.title = defaultTitle;
      if (metaDesc) metaDesc.content = defaultDesc;
      if (metaRobots && noindex) metaRobots.content = "index, follow";
    };
  }, [title, description, canonical, noindex, seoSlug, language, isUpcoming]);
}
