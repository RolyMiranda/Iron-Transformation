import { Link } from "wouter";
import { ChevronDown, Heart, Menu, Search } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/iron-transformation-design-system/components/ui/dropdown-menu";
import { resolveBrandAssetUrl, useBrandSettings } from "@/context/BrandSettingsContext";

export type ShowroomHeaderCategory = { id: string; label: string };

type Props = {
  spanish: boolean;
  categories: ShowroomHeaderCategory[];
  favoritesCount: number;
  onCategory: (id: string) => void;
  onSearch: () => void;
  onFavorites: () => void;
  onQuote: () => void;
  onLanguage: (language: "en" | "es") => void;
};

/** Immersive showroom header, mirroring the supplied showroom reference. */
export function ShowroomHeader({ spanish, categories, favoritesCount, onCategory, onSearch, onFavorites, onQuote, onLanguage }: Props) {
  const brand = useBrandSettings();
  const logoPath = resolveBrandAssetUrl(brand.publicLogoUrl);
  const links = [
    { href: "/portfolio", label: spanish ? "Proyectos" : "Projects", testId: "link-showroom-nav-projects" },
    { href: "/about", label: spanish ? "Nosotros" : "About", testId: "link-showroom-nav-about" },
    { href: "/contact", label: spanish ? "Contacto" : "Contact", testId: "link-showroom-nav-contact" },
  ];

  return (
    <div className="srx-header">
      <Link href="/" className="srx-brand" aria-label={`${brand.siteName} — home`} data-testid="link-showroom-home">
        <img src={logoPath} alt={`${brand.siteName} logo`} decoding="async" />
      </Link>

      <nav className="srx-nav" aria-label={spanish ? "Navegación principal" : "Main navigation"}>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <button type="button" className="srx-nav-link" data-testid="button-showroom-nav-products">
              {spanish ? "Productos" : "Products"}
              <ChevronDown aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" sideOffset={14} className="srx z-[110] min-w-56 rounded-lg p-2">
            {categories.map((category) => (
              <DropdownMenuItem key={category.id} className="srx-menu-item" data-testid={`menuitem-showroom-category-${category.id}`} onSelect={() => onCategory(category.id)}>
                {category.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {links.map((link) => (
          <Link key={link.href} href={link.href} className="srx-nav-link" data-testid={link.testId}>{link.label}</Link>
        ))}
      </nav>

      <div className="srx-actions">
        <button type="button" className="srx-icon-btn srx-header-search" aria-label={spanish ? "Buscar diseños" : "Search designs"} data-testid="button-showroom-header-search" onClick={onSearch}>
          <Search aria-hidden="true" />
        </button>
        <div className="srx-languages" role="group" aria-label={spanish ? "Idioma" : "Language"}>
          <button type="button" aria-pressed={!spanish} data-testid="button-showroom-language-en" onClick={() => onLanguage("en")}>EN</button>
          <span aria-hidden="true">|</span>
          <button type="button" aria-pressed={spanish} data-testid="button-showroom-language-es" onClick={() => onLanguage("es")}>ES</button>
        </div>
        <button type="button" className="srx-icon-btn" aria-label={spanish ? `Diseños guardados: ${favoritesCount}` : `Saved designs: ${favoritesCount}`} data-testid="button-showroom-saved" onClick={onFavorites}>
          <Heart aria-hidden="true" />
          {favoritesCount > 0 && <span className="srx-saved-count" data-testid="text-showroom-saved-count">{favoritesCount}</span>}
        </button>
        <Button type="button" className="srx-btn srx-btn-dark srx-header-quote" data-testid="button-showroom-header-quote" onClick={onQuote}>
          {spanish ? "Cotización gratis" : "Get a free quote"}
        </Button>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <button type="button" className="srx-icon-btn srx-mobile-menu" aria-label={spanish ? "Abrir navegación" : "Open navigation"} data-testid="button-showroom-mobile-menu">
              <Menu aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={10} className="srx z-[110] w-64 rounded-lg p-2">
            {categories.map((category) => (
              <DropdownMenuItem key={category.id} className="srx-menu-item" onSelect={() => onCategory(category.id)}>{category.label}</DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            {links.map((link) => (
              <DropdownMenuItem key={link.href} asChild className="srx-menu-item">
                <Link href={link.href}>{link.label}</Link>
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem className="srx-menu-item font-semibold" onSelect={onQuote}>{spanish ? "Cotización gratis" : "Get a free quote"}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
