import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Toaster } from '@workspace/iron-transformation-design-system/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Redirect, Route, Switch, Router as WouterRouter, useLocation, useSearch } from 'wouter';

import { CartProvider } from '@/context/CartContext';
import { useAdminAccess } from '@/context/AdminAccessContext';
import { BrandSettingsProvider } from '@/context/BrandSettingsContext';

import PublicLayout from '@/components/layout/PublicLayout';
const AdminLayout = lazy(() => import('@/components/layout/AdminLayout'));
const Catalog = lazy(() => import('@/pages/Catalog'));
import Home from '@/pages/Home';
const VirtualShowroom = lazy(() => import('@/pages/VirtualShowroom'));
const ProductDetail = lazy(() => import('@/pages/ProductDetail'));
const Portfolio = lazy(() => import('@/pages/Portfolio'));
const DoorPortfolio = lazy(() => import('@/pages/DoorPortfolio'));
const GatePortfolio = lazy(() => import('@/pages/GatePortfolio'));
const CategoryPortfolio = lazy(() => import('@/pages/CategoryPortfolio'));
const ProjectDetail = lazy(() => import('@/pages/ProjectDetail'));
const QuoteConfigurator = lazy(() => import('@/pages/QuoteConfigurator'));
const Shop = lazy(() => import('@/pages/Shop'));
const Cart = lazy(() => import('@/pages/Cart'));
const Checkout = lazy(() => import('@/pages/Checkout'));
const Login = lazy(() => import('@/pages/Login'));
const Register = lazy(() => import('@/pages/Register'));
const Account = lazy(() => import('@/pages/Account'));
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard'));
const OperationsToday = lazy(() => import('@/pages/admin/OperationsToday'));
const OperationsQuotes = lazy(() => import('@/pages/admin/OperationsQuotes'));
const OperationsVisits = lazy(() => import('@/pages/admin/OperationsVisits'));
const OperationsWorkshop = lazy(() => import('@/pages/admin/OperationsWorkshop'));
const OperationsAnalytics = lazy(() => import('@/pages/admin/OperationsAnalytics'));
const AdminProducts = lazy(() => import('@/pages/admin/AdminProducts'));
const AdminShopPreview = lazy(() => import('@/pages/admin/AdminShopPreview'));
const AdminWholesalePreview = lazy(() => import('@/pages/admin/AdminWholesalePreview'));
const AdminTechnicalSheets = lazy(() => import('@/pages/admin/AdminTechnicalSheets'));
const AdminPortfolio = lazy(() => import('@/pages/admin/AdminPortfolio'));
const AdminQuotes = lazy(() => import('@/pages/admin/AdminQuotes'));
const QuoteWorkflowPage = lazy(() => import('@/pages/admin/QuoteWorkflowPage'));
const AdminAppointments = lazy(() => import('@/pages/AdminAppointments'));
const AdminLaura = lazy(() => import('@/pages/admin/AdminLaura'));
const AdminLauraCalls = lazy(() => import('@/pages/admin/AdminLauraCalls'));
const AdminOrders = lazy(() => import('@/pages/admin/AdminOrders'));
const AdminProductionColors = lazy(() => import('@/pages/admin/AdminProductionColors'));
const AdminProjects = lazy(() => import('@/pages/admin/AdminProjects'));
const AdminCustomers = lazy(() => import('@/pages/admin/AdminCustomers'));
const AdminReviews = lazy(() => import('@/pages/admin/AdminReviews'));
const AdminSEO = lazy(() => import('@/pages/admin/AdminSEO'));
const AdminSocial = lazy(() => import('@/pages/admin/AdminSocial'));
const AdminAnalytics = lazy(() => import('@/pages/admin/AdminAnalytics'));
const AdminLogin = lazy(() => import('@/pages/admin/AdminLogin'));
const AdminHero = lazy(() => import('@/pages/admin/AdminHero'));
const AdminHomeGallery = lazy(() => import('@/pages/admin/AdminHomeGallery'));
const AdminMarketingPosts = lazy(() => import('@/pages/admin/AdminMarketingPosts'));
const AdminReels = lazy(() => import('@/pages/admin/AdminReels'));
const AdminConnections = lazy(() => import('@/pages/admin/AdminConnections'));
const AdminRedirects = lazy(() => import('@/pages/admin/AdminRedirects'));
const AdminRadar = lazy(() => import('@/pages/admin/AdminRadar'));
const AdminEmailMarketing = lazy(() => import('@/pages/admin/AdminEmailMarketing'));
const AdminCompletedProjects = lazy(() => import('@/pages/admin/AdminCompletedProjects'));
const AdminMaintenance = lazy(() => import('@/pages/admin/AdminMaintenance'));
const AdminGoogleAds = lazy(() => import('@/pages/admin/AdminGoogleAds'));
const AdminApiConfiguration = lazy(() => import('@/pages/admin/AdminApiConfiguration'));
const AdminInstallApp = lazy(() => import('@/pages/admin/AdminInstallApp'));
const AdminSectionHub = lazy(() => import('@/pages/admin/AdminSectionHub'));
const AdminSiteContent = lazy(() => import('@/pages/admin/AdminSiteContent'));
const AdminDataBackups = lazy(() => import('@/pages/admin/AdminDataBackups'));
const AdminBrandConfigurator = lazy(() => import('@/pages/admin/AdminBrandConfigurator'));
const AdminDoorCatalog = lazy(() => import('@/pages/admin/AdminDoorCatalog'));
const AdminGateCatalog = lazy(() => import('@/pages/admin/AdminGateCatalog'));
const AdminGateDesigner = lazy(() => import('@/pages/admin/AdminGateDesigner'));
const GateCatalogDetail = lazy(() => import('@/pages/GateCatalogDetail'));
const FenceCatalogDetail = lazy(() => import('@/pages/FenceCatalogDetail'));
const AdminFenceCatalog = lazy(() => import('@/pages/admin/AdminFenceCatalog'));
const StairRailingCatalogDetail = lazy(() => import('@/pages/StairRailingCatalogDetail'));
const AdminStairRailingCatalog = lazy(() => import('@/pages/admin/AdminStairRailingCatalog'));
const AdminClientUploads = lazy(() => import('@/pages/admin/AdminClientUploads'));
const AdminAccessRestricted = lazy(() => import('@/pages/admin/AdminAccessRestricted'));
const AdminUserManagement = lazy(() => import('@/pages/admin/AdminUserManagement'));
const ReviewPage = lazy(() => import('@/pages/ReviewPage'));
const ClientUploadPortal = lazy(() => import('@/pages/ClientUploadPortal'));
const CityServicePage = lazy(() => import('@/pages/CityServicePage'));
const About = lazy(() => import('@/pages/About'));
const Contact = lazy(() => import('@/pages/Contact'));
const Help = lazy(() => import('@/pages/Help'));
const TrackOrder = lazy(() => import('@/pages/TrackOrder'));
const LegalPage = lazy(() => import('@/pages/LegalPage'));
const ServiceLandingRoute = lazy(() => import('@/pages/ServiceLandingRoute'));
const ServicesHub = lazy(() => import('@/pages/ServicesHub'));
import ShopAvailabilityGate from '@/components/ShopAvailabilityGate';
const CareersWelders = lazy(() => import('@/pages/CareersWelders'));
const AdminHiring = lazy(() => import('@/pages/admin/AdminHiring'));
const AdminDirectWorkers = lazy(() => import('@/pages/admin/AdminDirectWorkers'));
const InstallerModule = lazy(() => import('../../iron-admin-panel/src/components/installer-module'));
const ShowroomManagement = lazy(() => import('../../iron-admin-panel/src/components/showroom-management'));
const QuoteReportPanel = lazy(() => import('../../iron-admin-panel/src/components/quote-report'));
import BrandLoader from '@/components/BrandLoader';
import CookieConsent from '@/components/CookieConsent';
import CallIntentModal from '@/components/CallIntentModal';
const MaintenancePage = lazy(() => import('@/pages/MaintenancePage'));
const Search = lazy(() => import('@/pages/Search'));
const BulkOrnamentOrder = lazy(() => import('@/pages/BulkOrnamentOrder'));
const Wholesale = lazy(() => import('@/pages/Wholesale'));
const WholesaleTracking = lazy(() => import('@/pages/WholesaleTracking'));
const AdminWholesale = lazy(() => import('@/pages/admin/AdminWholesale'));
const RegionalLandingPage = lazy(() => import('@/pages/RegionalLandingPage'));
const ScheduleAppointment = lazy(() => import('@/pages/ScheduleAppointment'));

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

function AdminQuotesView() {
  const search = useSearch();
  const view = new URLSearchParams(search).get("view");
  if (view === "classic") return <AdminQuotes />;
  if (view === "operations") return <OperationsQuotes />;
  return <QuoteWorkflowPage />;
}

const LayoutWrapper = ({ children, path }: { children: React.ReactNode; path: string }) => {
  // Buyer bearer links must not mount public analytics or conversion widgets.
  if (path === "/wholesale/order") return <>{children}</>;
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
        {() => <LayoutWrapper path="/admin"><OperationsToday /></LayoutWrapper>}
      </Route>
      <Route path="/admin/products">
        {() => <LayoutWrapper path="/admin"><AdminProducts /></LayoutWrapper>}
      </Route>
      <Route path="/admin/shop-preview">
        {() => <LayoutWrapper path="/admin"><AdminShopPreview /></LayoutWrapper>}
      </Route>
      <Route path="/admin/wholesale-preview">
        {() => <LayoutWrapper path="/admin"><AdminWholesalePreview /></LayoutWrapper>}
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
        {() => <LayoutWrapper path="/admin"><AdminQuotesView /></LayoutWrapper>}
      </Route>
      <Route path="/admin/quote-drafts">
        {() => <LayoutWrapper path="/admin"><AdminQuotes /></LayoutWrapper>}
      </Route>
      <Route path="/admin/quote-report">
        {() => <LayoutWrapper path="/admin"><AdminQuoteReport /></LayoutWrapper>}
      </Route>
      <Route path="/admin/appointments">
        {() => <LayoutWrapper path="/admin">{new URLSearchParams(window.location.search).get("view") === "classic" ? <AdminAppointments/> : <OperationsVisits />}</LayoutWrapper>}
      </Route>
      <Route path="/admin/workshop">
        {() => <LayoutWrapper path="/admin"><OperationsWorkshop /></LayoutWrapper>}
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
      <Route path="/admin/wholesale">
        {() => <LayoutWrapper path="/admin"><AdminWholesale /></LayoutWrapper>}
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
        {() => <LayoutWrapper path="/admin">{new URLSearchParams(window.location.search).get("view") === "classic" ? <AdminAnalytics/> : <OperationsAnalytics />}</LayoutWrapper>}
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
      <Route path="/admin/radar">
        {() => <LayoutWrapper path="/admin"><AdminRadar /></LayoutWrapper>}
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
      <Route path="/wholesale">
        {() => <LayoutWrapper path="/wholesale"><Wholesale /></LayoutWrapper>}
      </Route>
      <Route path="/wholesale/order/:token">
        {() => <LayoutWrapper path="/wholesale/order"><WholesaleTracking /></LayoutWrapper>}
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
  const isClientUpload = location.startsWith("/project-upload/") || location.startsWith("/wholesale/order/");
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
  if (path === "/virtual-showroom" || location.startsWith("/project-upload/") || location.startsWith("/wholesale/order/") || location === "/book" || location.startsWith("/schedule/")) return null;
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
              <Suspense fallback={<BrandLoader />}>
                <MaintenanceGate>
                  <Router />
                  <GlobalOverlays />
                </MaintenanceGate>
              </Suspense>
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
