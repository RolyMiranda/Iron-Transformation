import { useEffect, useState } from 'react';
import { Current } from './mockups/appointments/Current';
import { FullWidth } from './mockups/appointments/FullWidth';
import { Current as CurrentAdminNavigation } from './mockups/admin-navigation/Current';
import { Grouped } from './mockups/admin-navigation/Grouped';
import { AllVisibleDropdown } from './mockups/admin-navigation/AllVisibleDropdown';
import { Current as CurrentQuoteFlow } from './mockups/quote-flow/Current';
import { FastStart as FastStartQuoteFlow } from './mockups/quote-flow/FastStart';
import { ContactCurrent } from './mockups/quote-flow/ContactCurrent';
import { ContactFocused } from './mockups/quote-flow/ContactFocused';
import { Current as CurrentLauraCalls } from './mockups/laura-calls/Current';
import { Sectioned as SectionedLauraCalls } from './mockups/laura-calls/Sectioned';
import { Current as CurrentMobileAdmin } from './mockups/mobile-admin/Current';
import { MobileDashboard } from './mockups/mobile-admin/MobileDashboard';
import { CurrentHomeQuote } from './mockups/home-quote/Current';
import { RefinedHomeQuote } from './mockups/home-quote/Refined';
import { Current as CurrentShowroomQuote } from './mockups/showroom-quote/Current';
import { Horizontal as HorizontalShowroomQuote } from './mockups/showroom-quote/Horizontal';
import CurrentHomeBaseline from './mockups/Current';
import Home from './mockups/Home';

const previews = {
  'appointments/Current': Current,
  'appointments/FullWidth': FullWidth,
  'admin-navigation/Current': CurrentAdminNavigation,
  'admin-navigation/Grouped': Grouped,
  'admin-navigation/AllVisibleDropdown': AllVisibleDropdown,
  'quote-flow/Current': CurrentQuoteFlow,
  'quote-flow/FastStart': FastStartQuoteFlow,
  'quote-flow/ContactCurrent': ContactCurrent,
  'quote-flow/ContactFocused': ContactFocused,
  'laura-calls/Current': CurrentLauraCalls,
  'laura-calls/Sectioned': SectionedLauraCalls,
  'mobile-admin/Current': CurrentMobileAdmin,
  'mobile-admin/MobileDashboard': MobileDashboard,
  'home-quote/Current': CurrentHomeQuote,
  'home-quote/Refined': RefinedHomeQuote,
  'showroom-quote/Current': CurrentShowroomQuote,
  'showroom-quote/Horizontal': HorizontalShowroomQuote,
  'Current': CurrentHomeBaseline,
  'Home': Home,
};

function getPreviewPath() {
  return window.location.hash.replace(/^#\/?/, '').replace(/\/$/, '');
}

export default function App() {
  const [previewPath, setPreviewPath] = useState(getPreviewPath);

  useEffect(() => {
    const updatePath = () => setPreviewPath(getPreviewPath());
    window.addEventListener('hashchange', updatePath);
    return () => window.removeEventListener('hashchange', updatePath);
  }, []);

  const Preview = previews[previewPath as keyof typeof previews];

  if (!Preview) {
    return (
      <main className="grid min-h-screen place-items-center bg-background p-8 text-center text-foreground">
        <p>Selecciona una vista de invitaciones desde el lienzo.</p>
      </main>
    );
  }

  return <Preview />;
}