import { useEffect } from "react";

interface SEOOptions {
  title?: string;
  description?: string;
  canonical?: string;
  noindex?: boolean;
}

/**
 * Sets page-specific <title> and <meta name="description"> on mount.
 * Restores the default on unmount so navigating back to home is clean.
 */
export function useSEO({ title, description, canonical, noindex = false }: SEOOptions) {
  const defaultTitle =
    "Iron Transformation | Custom Iron Railings, Gates & Doors – Clearwater, FL";
  const defaultDesc =
    "Clearwater-based custom iron fabrication serving all of Florida. Hand-forged railings, security gates, iron entry doors, fences & ornamental metalwork. Free estimates.";

  useEffect(() => {
    const fullTitle = title
      ? `${title} | Iron Transformation – Clearwater, FL`
      : defaultTitle;

    document.title = fullTitle;

    let metaDesc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement("meta");
      metaDesc.name = "description";
      document.head.appendChild(metaDesc);
    }
    metaDesc.content = description ?? defaultDesc;

    let ogTitle = document.querySelector<HTMLMetaElement>('meta[property="og:title"]');
    if (!ogTitle) {
      ogTitle = document.createElement("meta");
      ogTitle.setAttribute("property", "og:title");
      document.head.appendChild(ogTitle);
    }
    ogTitle.content = fullTitle;

    let ogDescription = document.querySelector<HTMLMetaElement>('meta[property="og:description"]');
    if (!ogDescription) {
      ogDescription = document.createElement("meta");
      ogDescription.setAttribute("property", "og:description");
      document.head.appendChild(ogDescription);
    }
    ogDescription.content = description ?? defaultDesc;

    let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement("meta");
      ogUrl.setAttribute("property", "og:url");
      document.head.appendChild(ogUrl);
    }
    ogUrl.content = canonical ?? window.location.href;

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

    return () => {
      document.title = defaultTitle;
      if (metaDesc) metaDesc.content = defaultDesc;
      if (metaRobots && noindex) metaRobots.content = "index, follow";
    };
  }, [title, description, canonical, noindex]);
}
