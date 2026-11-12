import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Toaster } from '@workspace/iron-transformation-design-system/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Redirect, Route, Switch, Router as WouterRouter, useLocation } from 'wouter';

import { CartProvider } from '@/context/CartContext';
import { useAdminAccess } from '@/context/AdminAccessContext';
import { BrandSettingsProvider } from '@/context/BrandSettingsContext';

import PublicLayout from '@/components/layout/PublicLayout';
import AdminLayout from '@/components/layout/AdminLayout';

import Catalog from '@/pages/Catalog';
import Home from '@/pages/Home';
import VirtualShowroom from '@/pages/VirtualShowroom';
import ProductDetail from '@/pages/ProductDetail';
import Portfolio from '@/pages/Portfolio';
import DoorPortfolio from '@/pages/DoorPortfolio';
import GatePortfolio from '@/pages/GatePortfolio';
import CategoryPortfolio from '@/pages/CategoryPortfolio';
import ProjectDetail from '@/pages/ProjectDetail';
import QuoteConfigurator from '@/pages/QuoteConfigurator';
import Shop from '@/pages/Shop';
import Cart from '@/pages/Cart';
import Checkout from '@/pages/Checkout';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import Account from '@/pages/Account';

import AdminDashboard from '@/pages/admin/AdminDashboard';
import AdminProducts from '@/pages/admin/AdminProducts';
import AdminTechnicalSheets from '@/pages/admin/AdminTechnicalSheets';
import AdminPortfolio from '@/pages/admin/AdminPortfolio';
import AdminQuotes from '@/pages/admin/AdminQuotes';
import AdminAppointments from '@/pages/AdminAppointments';
import AdminLaura from '@/pages/admin/AdminLaura';
import AdminLauraCalls from '@/pages/admin/AdminLauraCalls';
import AdminOrders from '@/pages/admin/AdminOrders';
import AdminProductionColors from '@/pages/admin/AdminProductionColors';
import AdminProjects from '@/pages/admin/AdminProjects';
import AdminCustomers from '@/pages/admin/AdminCustomers';
import AdminReviews from '@/pages/admin/AdminReviews';
import AdminSEO from '@/pages/admin/AdminSEO';
import AdminSocial from '@/pages/admin/AdminSocial';
import AdminAnalytics from '@/pages/admin/AdminAnalytics';
import AdminLogin from '@/pages/admin/AdminLogin';
import AdminHero from '@/pages/admin/AdminHero';
import AdminHomeGallery from '@/pages/admin/AdminHomeGallery';
import AdminMarketingPosts from '@/pages/admin/AdminMarketingPosts';
import AdminReels from '@/pages/admin/AdminReels';
import AdminConnections from '@/pages/admin/AdminConnections';
import AdminRedirects from '@/pages/admin/AdminRedirects';
import AdminEmailMarketing from '@/pages/admin/AdminEmailMarketing';
import AdminCompletedProjects from '@/pages/admin/AdminCompletedProjects';
import AdminMaintenance from '@/pages/admin/AdminMaintenance';
import AdminGoogleAds from '@/pages/admin/AdminGoogleAds';
import AdminApiConfiguration from '@/pages/admin/AdminApiConfiguration';
import AdminInstallApp from '@/pages/admin/AdminInstallApp';
import AdminSectionHub from '@/pages/admin/AdminSectionHub';
import AdminSiteContent from '@/pages/admin/AdminSiteContent';
import AdminDataBackups from '@/pages/admin/AdminDataBackups';
import AdminBrandConfigurator from '@/pages/admin/AdminBrandConfigurator';
import AdminDoorCatalog from '@/pages/admin/AdminDoorCatalog';
import AdminGateCatalog from '@/pages/admin/AdminGateCatalog';
import AdminGateDesigner from '@/pages/admin/AdminGateDesigner';
import GateCatalogDetail from '@/pages/GateCatalogDetail';
import FenceCatalogDetail from '@/pages/FenceCatalogDetail';
import AdminFenceCatalog from '@/pages/admin/AdminFenceCatalog';
import StairRailingCatalogDetail from '@/pages/StairRailingCatalogDetail';
import AdminStairRailingCatalog from '@/pages/admin/AdminStairRailingCatalog';
import AdminClientUploads from '@/pages/admin/AdminClientUploads';
import AdminAccessRestricted from '@/pages/admin/AdminAccessRestricted';
import AdminUserManagement from '@/pages/admin/AdminUserManagement';
import ReviewPage from '@/pages/ReviewPage';
import ClientUploadPortal from '@/pages/ClientUploadPortal';
import CityServicePage from '@/pages/CityServicePage';
import About from '@/pages/About';
import Contact from '@/pages/Contact';
import Help from '@/pages/Help';
import TrackOrder from '@/pages/TrackOrder';
import LegalPage from '@/pages/LegalPage';
import ServiceLandingRoute from '@/pages/ServiceLandingRoute';
import ServicesHub from '@/pages/ServicesHub';
import ShopAvailabilityGate from '@/components/ShopAvailabilityGate';
import CareersWelders from '@/pages/CareersWelders';
import AdminHiring from '@/pages/admin/AdminHiring';
import AdminDirectWorkers from '@/pages/admin/AdminDirectWorkers';
import InstallerModule from '../../iron-admin-panel/src/components/installer-module';
import ShowroomManagement from '../../iron-admin-panel/src/components/showroom-management';
import QuoteReportPanel from '../../iron-admin-panel/src/components/quote-report';
import BrandLoader from '@/components/BrandLoader';
import CookieConsent from '@/components/CookieConsent';
import CallIntentModal from '@/components/CallIntentModal';
import MaintenancePage from '@/pages/MaintenancePage';
import Search from '@/pages/Search';
import BulkOrnamentOrder from '@/pages/BulkOrnamentOrder';
import RegionalLandingPage from '@/pages/RegionalLandingPage';
import ScheduleAppointment from '@/pages/ScheduleAppointment';

const queryClient = new QueryClient();

const MASTER_ONLY_ADMIN_ROUTES = new Set([
  '/admin/api-configuration',
  '/admin/connections',
  '/admin/google-ads',
  '/admin/maintenance',
  '/admin/backups',
  '/admin/brand-configurator',
  '/admin/laura-calls',
  '/admin/gate-designer',
]);

function FullAdminRoute({ path, children }: { path: string; children: React.ReactNode }) {
  const { isFullAdmin } = useAdminAccess();
  return isFullAdmin || !MASTER_ONLY_ADMIN_ROUTES.has(path) ? <>{children}</> : <AdminAccessRestricted />;
}

function AdminShowroom() {
  const { isFullAdmin } = useAdminAccess();
  const [, setLocation] = useLocation();
  return (
    <ShowroomManagement
      canPublish={isFullAdmin}
      onSessionExpired={() => setLocation("/admin/login?returnTo=%2Fadmin%2Fshowroom")}
      onOpenProducts={() => setLocation("/admin/products")}
      onOpenQuotes={() => setLocation("/admin/quotes")}
    />
  );
}

function AdminQuoteReport() {
  const [, setLocation] = useLocation();
  return (
    <QuoteReportPanel
      onSessionExpired={() => setLocation("/admin/login?returnTo=%2Fadmin%2Fquote-report")}
    />
  );
}

const LayoutWrapper = ({ children, path }: { children: React.ReactNode; path: string }) => {
  if (path.startsWith('/admin')) {
    return <AdminLayout>{children}</AdminLayout>;
  }
  // Auth pages use no layout (standalone)
  if (path === '/login' || path === '/register') {
    return <>{children}</>;
  }
  return <PublicLayout>{children}</PublicLayout>;
};

function Router() {
  const [currentPath, setLocation] = useLocation();
  if (
    currentPath.split("?")[0].replace(/\/+$/, "") === "/virtual-showroom"
    || (typeof window !== "undefined" && window.location.pathname.replace(/\/+$/, "").endsWith("/virtual-showroom"))
  ) {
    return <VirtualShowroom />;
  }
  return (
    <Switch>
      {/* Admin Routes */}
      <Route path="/admin/negocio">
        {() => <LayoutWrapper path="/admin"><AdminSectionHub /></LayoutWrapper>}
      </Route>
      <Route path="/admin/contenido">
        {() => <LayoutWrapper path="/admin"><AdminSectionHub /></LayoutWrapper>}
      </Route>
      <Route path="/admin/sistema">
        {() => <LayoutWrapper path="/admin"><AdminSectionHub /></LayoutWrapper>}
      </Route>
      <Route path="/admin/users">
        {() => <LayoutWrapper path="/admin"><FullAdminRoute path="/admin/users"><AdminUserManagement /></FullAdminRoute></LayoutWrapper>}
      </Route>
      <Route path="/admin">
        {() => <LayoutWrapper path="/admin"><AdminDashboard /></LayoutWrapper>}
      </Route>
      <Route path="/admin/products">
        {() => <LayoutWrapper path="/admin"><AdminProducts /></LayoutWrapper>}
      </Route>
      <Route path="/admin/door-catalog">
        {() => <LayoutWrapper path="/admin"><AdminDoorCatalog /></LayoutWrapper>}
      </Route>
      <Route path="/admin/gate-catalog">
        {() => <LayoutWrapper path="/admin"><AdminGateCatalog /></LayoutWrapper>}
      </Route>
      <Route path="/admin/gate-designer">
        {() => <LayoutWrapper path="/admin"><FullAdminRoute path="/admin/gate-designer"><AdminGateDesigner /></FullAdminRoute></LayoutWrapper>}
      </Route>
      <Route path="/admin/fence-catalog">
        {() => <LayoutWrapper path="/admin"><AdminFenceCatalog /></LayoutWrapper>}
      </Route>
      <Route path="/admin/stair-railing-catalog">
        {() => <LayoutWrapper path="/admin"><AdminStairRailingCatalog /></LayoutWrapper>}
      </Route>
      <Route path="/admin/technical-sheets">
        {() => <LayoutWrapper path="/admin"><AdminTechnicalSheets /></LayoutWrapper>}
      </Route>
      <Route path="/admin/portfolio">
        {() => <LayoutWrapper path="/admin"><AdminPortfolio /></LayoutWrapper>}
      </Route>
      <Route path="/admin/quotes">
        {() => <LayoutWrapper path="/admin"><AdminQuotes /></LayoutWrapper>}
      </Route>
      <Route path="/admin/quote-report">
        {() => <LayoutWrapper path="/admin"><AdminQuoteReport /></LayoutWrapper>}
      </Route>
      <Route path="/admin/appointments">
        {() => <LayoutWrapper path="/admin"><AdminAppointments /></LayoutWrapper>}
      </Route>
      <Route path="/admin/laura">
        {() => <LayoutWrapper path="/admin"><AdminLaura /></LayoutWrapper>}
      </Route>
      <Route path="/admin/laura-calls">
        {() => <LayoutWrapper path="/admin"><FullAdminRoute path="/admin/laura-calls"><AdminLauraCalls /></FullAdminRoute></LayoutWrapper>}
      </Route>
      <Route path="/admin/orders">
        {() => <LayoutWrapper path="/admin"><AdminOrders /></LayoutWrapper>}
      </Route>
      <Route path="/admin/production-colors">
        {() => <LayoutWrapper path="/admin"><AdminProductionColors /></LayoutWrapper>}
      </Route>
      <Route path="/admin/projects">
        {() => <LayoutWrapper path="/admin"><AdminProjects /></LayoutWrapper>}
      </Route>
      <Route path="/admin/installations">
        {() => <LayoutWrapper path="/admin"><InstallerModule onSessionExpired={() => setLocation("/admin/login?returnTo=%2Fadmin%2Finstallations")} /></LayoutWrapper>}
      </Route>
      <Route path="/admin/customers">
        {() => <LayoutWrapper path="/admin"><AdminCustomers /></LayoutWrapper>}
      </Route>
      <Route path="/admin/client-uploads">
        {() => <LayoutWrapper path="/admin"><AdminClientUploads /></LayoutWrapper>}
      </Route>
      <Route path="/admin/analytics">
        {() => <LayoutWrapper path="/admin"><AdminAnalytics /></LayoutWrapper>}
      </Route>
      <Route path="/admin/reviews">
        {() => <LayoutWrapper path="/admin"><AdminReviews /></LayoutWrapper>}
      </Route>
      <Route path="/admin/seo">
        {() => <LayoutWrapper path="/admin"><AdminSEO /></LayoutWrapper>}
      </Route>
      <Route path="/admin/social">
        {() => <LayoutWrapper path="/admin"><AdminSocial /></LayoutWrapper>}
      </Route>
      <Route path="/admin/hero">
        {() => <LayoutWrapper path="/admin"><AdminHero /></LayoutWrapper>}
      </Route>
      <Route path="/admin/home-gallery">
        {() => <LayoutWrapper path="/admin"><AdminHomeGallery /></LayoutWrapper>}
      </Route>
      <Route path="/admin/marketing-posts">
        {() => <LayoutWrapper path="/admin"><AdminMarketingPosts /></LayoutWrapper>}
      </Route>
      <Route path="/admin/reels">
        {() => <LayoutWrapper path="/admin"><AdminReels /></LayoutWrapper>}
      </Route>
      <Route path="/admin/site-content">
        {() => <LayoutWrapper path="/admin"><AdminSiteContent /></LayoutWrapper>}
      </Route>
      <Route path="/admin/showroom">
        {() => <LayoutWrapper path="/admin"><AdminShowroom /></LayoutWrapper>}
      </Route>
      <Route path="/admin/connections">
        {() => <LayoutWrapper path="/admin"><FullAdminRoute path="/admin/connections"><AdminConnections /></FullAdminRoute></LayoutWrapper>}
      </Route>
      <Route path="/admin/redirects">
        {() => <LayoutWrapper path="/admin"><AdminRedirects /></LayoutWrapper>}
      </Route>
      <Route path="/admin/email-marketing">
        {() => <LayoutWrapper path="/admin"><AdminEmailMarketing /></LayoutWrapper>}
      </Route>
      <Route path="/admin/completed-projects">
        {() => <LayoutWrapper path="/admin"><AdminCompletedProjects /></LayoutWrapper>}
      </Route>
      <Route path="/admin/maintenance">
        {() => <LayoutWrapper path="/admin"><FullAdminRoute path="/admin/maintenance"><AdminMaintenance /></FullAdminRoute></LayoutWrapper>}
      </Route>
      <Route path="/admin/google-ads">
        {() => <LayoutWrapper path="/admin"><FullAdminRoute path="/admin/google-ads"><AdminGoogleAds /></FullAdminRoute></LayoutWrapper>}
      </Route>
      <Route path="/admin/api-configuration">
        {() => <LayoutWrapper path="/admin"><FullAdminRoute path="/admin/api-configuration"><AdminApiConfiguration /></FullAdminRoute></LayoutWrapper>}
      </Route>
      <Route path="/admin/install">
        {() => <LayoutWrapper path="/admin"><AdminInstallApp /></LayoutWrapper>}
      </Route>
      <Route path="/admin/backups">
        {() => <LayoutWrapper path="/admin"><FullAdminRoute path="/admin/backups"><AdminDataBackups /></FullAdminRoute></LayoutWrapper>}
      </Route>
      <Route path="/admin/brand-configurator">
        {() => <LayoutWrapper path="/admin"><FullAdminRoute path="/admin/brand-configurator"><AdminBrandConfigurator /></FullAdminRoute></LayoutWrapper>}
      </Route>
      <Route path="/admin/hiring">
        {() => <LayoutWrapper path="/admin"><AdminHiring /></LayoutWrapper>}
      </Route>
      <Route path="/admin/direct-workers">
        {() => <LayoutWrapper path="/admin"><AdminDirectWorkers /></LayoutWrapper>}
      </Route>
      {/* Admin login — standalone (no admin sidebar, no auth check) */}
      <Route path="/admin/login">
        {() => <AdminLogin />}
      </Route>

      {/* Auth Routes (standalone — no nav/footer) */}
      <Route path="/login">
        {() => <LayoutWrapper path="/login"><Login /></LayoutWrapper>}
      </Route>
      <Route path="/register">
        {() => <LayoutWrapper path="/register"><Register /></LayoutWrapper>}
      </Route>

      {/* Public Routes */}
      <Route path="/search">
        {() => <LayoutWrapper path="/search"><Search /></LayoutWrapper>}
      </Route>
      <Route path="/project-upload/:token">
        {() => <ClientUploadPortal />}
      </Route>
      <Route path="/schedule/:token">
        {() => <ScheduleAppointment />}
      </Route>
      <Route path="/book">
        {() => <ScheduleAppointment />}
      </Route>
      <Route path="/careers/welders">
        {() => <LayoutWrapper path="/careers/welders"><CareersWelders /></LayoutWrapper>}
      </Route>
      <Route path="/virtual-showroom">
        {() => <VirtualShowroom />}
      </Route>
      <Route path="/">
        {() => <LayoutWrapper path="/"><Home /></LayoutWrapper>}
      </Route>
      <Route path="/shop">
        {() => <LayoutWrapper path="/shop"><ShopAvailabilityGate><Shop /></ShopAvailabilityGate></LayoutWrapper>}
      </Route>
      <Route path="/catalog">
        {() => <LayoutWrapper path="/catalog"><ShopAvailabilityGate><Catalog /></ShopAvailabilityGate></LayoutWrapper>}
      </Route>
      <Route path="/ornament-bulk-order">
        {() => <LayoutWrapper path="/ornament-bulk-order"><BulkOrnamentOrder /></LayoutWrapper>}
      </Route>
      <Route path="/catalog/:slug">
        {() => <LayoutWrapper path="/catalog"><ShopAvailabilityGate><ProductDetail /></ShopAvailabilityGate></LayoutWrapper>}
      </Route>
      <Route path="/gates/portfolio">
        {() => <LayoutWrapper path="/gates/portfolio"><GatePortfolio /></LayoutWrapper>}
      </Route>
      <Route path="/gates/catalog/:slug">
        {() => <LayoutWrapper path="/gates/catalog"><GateCatalogDetail /></LayoutWrapper>}
      </Route>
      <Route path="/railings/portfolio">
        {() => <LayoutWrapper path="/railings/portfolio"><CategoryPortfolio category="railings" /></LayoutWrapper>}
      </Route>
      <Route path="/stairs/portfolio">
        {() => <LayoutWrapper path="/stairs/portfolio"><CategoryPortfolio category="stairs" /></LayoutWrapper>}
      </Route>
      <Route path="/iron-doors/portfolio">
        {() => <LayoutWrapper path="/iron-doors/portfolio"><DoorPortfolio /></LayoutWrapper>}
      </Route>
      <Route path="/gates">
        {() => <LayoutWrapper path="/gates"><ServiceLandingRoute /></LayoutWrapper>}
      </Route>
      <Route path="/fencing/portfolio">
        {() => <LayoutWrapper path="/fencing/portfolio"><CategoryPortfolio category="fencing" /></LayoutWrapper>}
      </Route>
      <Route path="/fencing/catalog/:slug">
        {() => <LayoutWrapper path="/fencing/catalog"><FenceCatalogDetail /></LayoutWrapper>}
      </Route>
      <Route path="/fencing/catalog">
        {() => <Redirect to="/fencing#fence-catalog" />}
      </Route>
      <Route path="/stairs/catalog">
        {() => <Redirect to="/stairs#stair-railing-catalog" />}
      </Route>
      <Route path="/railings/catalog">
        {() => <Redirect to="/railings#stair-railing-catalog" />}
      </Route>
      <Route path="/railings/catalog/:slug">
        {() => <LayoutWrapper path="/railings/catalog"><StairRailingCatalogDetail catalogBase="/railings" /></LayoutWrapper>}
      </Route>
      <Route path="/stairs/catalog/:slug">
        {() => <LayoutWrapper path="/stairs/catalog"><StairRailingCatalogDetail /></LayoutWrapper>}
      </Route>
      <Route path="/fencing">
        {() => <LayoutWrapper path="/fencing"><ServiceLandingRoute /></LayoutWrapper>}
      </Route>
      <Route path="/railings">
        {() => <LayoutWrapper path="/railings"><ServiceLandingRoute /></LayoutWrapper>}
      </Route>
      <Route path="/stairs">
        {() => <LayoutWrapper path="/stairs"><ServiceLandingRoute /></LayoutWrapper>}
      </Route>
      <Route path="/iron-doors">
        {() => <LayoutWrapper path="/iron-doors"><ServiceLandingRoute /></LayoutWrapper>}
      </Route>
      <Route path="/services">
        {() => <LayoutWrapper path="/services"><ServicesHub /></LayoutWrapper>}
      </Route>
      <Route path="/services/custom-iron-gates-clearwater-belleair">
        {() => <LayoutWrapper path="/services"><RegionalLandingPage slug="custom-iron-gates-clearwater-belleair" /></LayoutWrapper>}
      </Route>
      <Route path="/services/coastal-iron-gates-clearwater-beach-sand-key">
        {() => <LayoutWrapper path="/services"><RegionalLandingPage slug="coastal-iron-gates-clearwater-beach-sand-key" /></LayoutWrapper>}
      </Route>
      <Route path="/services/custom-gates-palm-harbor-dunedin-safety-harbor">
        {() => <LayoutWrapper path="/services"><RegionalLandingPage slug="custom-gates-palm-harbor-dunedin-safety-harbor" /></LayoutWrapper>}
      </Route>
      <Route path="/services/iron-railings-coastal-pinellas">
        {() => <LayoutWrapper path="/services"><RegionalLandingPage slug="iron-railings-coastal-pinellas" /></LayoutWrapper>}
      </Route>
      <Route path="/portfolio">
        {() => <LayoutWrapper path="/portfolio"><Portfolio /></LayoutWrapper>}
      </Route>
      <Route path="/about">
        {() => <LayoutWrapper path="/about"><About /></LayoutWrapper>}
      </Route>
      <Route path="/contact">
        {() => <LayoutWrapper path="/contact"><Contact /></LayoutWrapper>}
      </Route>
      <Route path="/help">
        {() => <LayoutWrapper path="/help"><Help /></LayoutWrapper>}
      </Route>
      <Route path="/track-order">
        {() => <LayoutWrapper path="/track-order"><TrackOrder /></LayoutWrapper>}
      </Route>
      <Route path="/privacy-policy">
        {() => <LayoutWrapper path="/privacy-policy"><LegalPage slug="privacy" /></LayoutWrapper>}
      </Route>
      <Route path="/terms-and-conditions">
        {() => <LayoutWrapper path="/terms-and-conditions"><LegalPage slug="terms" /></LayoutWrapper>}
      </Route>
      <Route path="/shipping-delivery">
        {() => <LayoutWrapper path="/shipping-delivery"><LegalPage slug="shipping" /></LayoutWrapper>}
      </Route>
      <Route path="/returns-refunds">
        {() => <LayoutWrapper path="/returns-refunds"><LegalPage slug="returns" /></LayoutWrapper>}
      </Route>
      <Route path="/cookie-policy">
        {() => <LayoutWrapper path="/cookie-policy"><LegalPage slug="cookies" /></LayoutWrapper>}
      </Route>
      <Route path="/accessibility">
        {() => <LayoutWrapper path="/accessibility"><LegalPage slug="accessibility" /></LayoutWrapper>}
      </Route>
      <Route path="/portfolio/:slug">
        {() => <LayoutWrapper path="/portfolio"><ProjectDetail /></LayoutWrapper>}
      </Route>
      <Route path="/services/:city">
        {() => <LayoutWrapper path="/services"><CityServicePage /></LayoutWrapper>}
      </Route>
      <Route path="/services/:landing">
        {() => <LayoutWrapper path="/services"><RegionalLandingPage /></LayoutWrapper>}
      </Route>
      <Route path="/quote">
        {() => <LayoutWrapper path="/quote"><QuoteConfigurator /></LayoutWrapper>}
      </Route>
      <Route path="/cart">
        {() => <LayoutWrapper path="/cart"><ShopAvailabilityGate><Cart /></ShopAvailabilityGate></LayoutWrapper>}
      </Route>
      <Route path="/checkout">
        {() => <LayoutWrapper path="/checkout"><ShopAvailabilityGate><Checkout /></ShopAvailabilityGate></LayoutWrapper>}
      </Route>
      <Route path="/account">
        {() => <LayoutWrapper path="/account"><Account /></LayoutWrapper>}
      </Route>
      <Route path="/review/:token">
        {() => <ReviewPage />}
      </Route>
      {/* Unknown public paths return to the studio home instead of dead-ending. */}
      <Route>
        {() => <Redirect to="/" />}
      </Route>
    </Switch>
  );
}

type MaintenanceStatus = {
  enabled: boolean;
  message: string;
};

function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [status, setStatus] = useState<MaintenanceStatus | null>(null);
  const isAdmin = location === "/admin" || location.startsWith("/admin/");
  const isClientUpload = location.startsWith("/project-upload/");
  const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

  useEffect(() => {
    let cancelled = false;
    setStatus(null);
    fetch(`${BASE}/api/maintenance/status`, { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Maintenance status unavailable");
        return response.json() as Promise<MaintenanceStatus>;
      })
      .then((data) => {
        if (!cancelled) setStatus({ enabled: Boolean(data.enabled), message: data.message });
      })
      .catch(() => {
        // If the status endpoint is unavailable, keep the public site visible
        // rather than taking it offline because of a transient read failure.
        if (!cancelled) setStatus({ enabled: false, message: "" });
      });
    return () => {
      cancelled = true;
    };
  }, [BASE, isAdmin]);

  if (!isAdmin && !isClientUpload && status?.enabled) {
    return <MaintenancePage message={status.message} />;
  }

  return <>{children}</>;
}

function GlobalOverlays() {
  const [location] = useLocation();
  const path = location.split("?")[0].replace(/\/+$/, "") || "/";
  if (path === "/virtual-showroom" || location.startsWith("/project-upload/") || location === "/book" || location.startsWith("/schedule/")) return null;
  return (
    <>
      <CookieConsent />
      <CallIntentModal />
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrandSettingsProvider>
        <CartProvider>
          <TooltipProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
              <MaintenanceGate>
                <Router />
                <GlobalOverlays />
              </MaintenanceGate>
            </WouterRouter>
            <Toaster />
          </TooltipProvider>
        </CartProvider>
        <BrandLoader />
      </BrandSettingsProvider>
    </QueryClientProvider>
  );
}

export default App;
